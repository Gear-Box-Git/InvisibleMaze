import type { DataConnection, Peer, PeerOptions } from 'peerjs';
import { Emitter } from '../core/emitter';
import { type Message, readMessage, type Side } from '../core/rules/lookout';

/** Raise when the messages or the maze rules change, so two different versions don't get out of step. */
const VERSION = 1;
const PING = 2000;
/** A guest looks for a window on the same computer this long before going online. */
const NEARBY = 700;
const RETRY = 3000;
const PEER_PREFIX = 'inv-maze-lookout-';

/** An open line to one other screen. */
interface Wire {
  send(data: object): void;
  close(): void;
  /** Silence longer than this means the other screen has gone. */
  patience: number;
}

/** What a transport reports about its wire. */
interface Ears {
  open(wire: Wire): void;
  data(wire: Wire, data: unknown): void;
  closed(wire: Wire): void;
}

export type Trouble = 'offline' | 'not-found' | 'full' | 'version';

export interface LinkEvents {
  /** The friend is here. Also after they were lost and came back. */
  joined: Record<string, never>;
  left: Record<string, never>;
  message: Message;
  /** Something to tell the player while we keep trying. Null when it has passed. */
  trouble: { what: Trouble | null };
}

/**
 * Joins two screens that share a code. Windows in the same browser talk directly; other devices are
 * introduced by a PeerJS server and then talk to each other. Reconnects by itself until closed.
 */
export class Link {
  readonly events = new Emitter<LinkEvents>();
  private wire: Wire | null = null;
  private greeted = false;
  private heard = 0;
  private stops: (() => void)[] = [];
  private retry: ReturnType<typeof setTimeout> | undefined;
  private attempt: (() => void) | null = null;
  private closed = false;
  private beat = setInterval(() => this.heartbeat(), PING);
  private onHide = () => this.wire?.close();

  constructor(readonly side: Side, readonly code: string) {
    addEventListener('pagehide', this.onHide);
    if (side === 'host') this.stops.push(hostNearby(code, this.ears), hostOnline(code, this.ears, (what) => this.trouble(what)));
    else this.seek();
  }

  get connected(): boolean {
    return this.greeted;
  }

  send(message: Message): void {
    if (this.greeted) this.wire?.send(message);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.events.clear();
    clearInterval(this.beat);
    clearTimeout(this.retry);
    removeEventListener('pagehide', this.onHide);
    this.wire?.close();
    this.wire = null;
    this.greeted = false;
    this.attempt?.();
    this.stops.forEach((stop) => stop());
  }

  private ears: Ears = {
    open: (wire) => {
      if (this.closed || this.wire) {
        wire.send({ t: 'full' });
        // Give the message time to leave before hanging up.
        setTimeout(() => wire.close(), 500);
        return;
      }
      this.wire = wire;
      this.greeted = false;
      this.heard = performance.now();
      wire.send({ t: 'hello', v: VERSION });
    },
    data: (wire, data) => {
      if (wire !== this.wire || !data || typeof data !== 'object') return;
      this.heard = performance.now();
      const { t, v } = data as { t?: unknown; v?: unknown };
      if (t === 'hello' && !this.greeted) {
        if (v !== VERSION) this.trouble('version');
        else {
          this.greeted = true;
          this.trouble(null);
          this.events.emit('joined', {});
        }
      } else if (t === 'full') {
        this.trouble('full');
      } else if (this.greeted) {
        const message = readMessage(data);
        if (message) this.events.emit('message', message);
      }
    },
    closed: (wire) => {
      if (wire === this.wire) this.drop();
    },
  };

  private trouble(what: Trouble | null): void {
    if (!this.closed && !(this.greeted && what)) this.events.emit('trouble', { what });
  }

  private heartbeat(): void {
    if (!this.wire) return;
    if (performance.now() - this.heard > this.wire.patience) {
      this.wire.close();
      this.drop();
    } else this.wire.send({ t: 'ping' });
  }

  private drop(): void {
    const was = this.greeted;
    this.wire = null;
    this.greeted = false;
    if (this.closed) return;
    if (was) this.events.emit('left', {});
    if (this.side === 'guest') this.seekAgain();
  }

  /** Guest: try this computer first, then online. */
  private seek(): void {
    this.attempt?.();
    const stopNearby = seekNearby(this.code, this.ears);
    let stopOnline: (() => void) | null = null;
    const timer = setTimeout(() => {
      if (this.wire) return;
      stopNearby();
      stopOnline = seekOnline(this.code, this.ears, (what) => {
        this.trouble(what);
        this.seekAgain();
      });
    }, NEARBY);
    this.attempt = () => {
      clearTimeout(timer);
      stopNearby();
      stopOnline?.();
      this.attempt = null;
    };
  }

  private seekAgain(): void {
    clearTimeout(this.retry);
    this.retry = setTimeout(() => {
      if (!this.closed && !this.wire) this.seek();
    }, RETRY);
  }
}

// ---- Windows of the same browser ----

type Note = { from: string; to?: string; data?: unknown; bye?: true };

const channelName = (code: string) => `invisible-maze/lookout/${code}`;
const newId = () => Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join('');

/** Turns the shared channel into one-to-one wires, one per sender. */
function openChannel(code: string, side: Side, ears: Ears): { say(note: Omit<Note, 'from'>): void; stop(): void } {
  if (typeof BroadcastChannel === 'undefined') return { say() {}, stop() {} };
  const me = newId();
  const channel = new BroadcastChannel(channelName(code));
  const wires = new Map<string, Wire>();
  let open = true;
  const say = (note: Omit<Note, 'from'>) => {
    if (open) channel.postMessage({ from: me, ...note });
  };
  channel.onmessage = (e: MessageEvent<Note>) => {
    const { from, to, data, bye } = e.data;
    // A note to nobody in particular is a guest knocking, which only the host answers.
    if (to ? to !== me : side !== 'host') return;
    let wire = wires.get(from);
    if (bye) {
      wires.delete(from);
      if (wire) ears.closed(wire);
      return;
    }
    if (!wire) {
      wire = {
        // Hidden windows have their timers slowed to one a minute, and leaving says so by itself.
        patience: 150_000,
        send: (d) => say({ to: from, data: d }),
        close: () => {
          if (wires.delete(from)) say({ to: from, bye: true });
        },
      };
      wires.set(from, wire);
      ears.open(wire);
    }
    if (data) ears.data(wire, data);
  };
  return {
    say,
    stop: () => {
      wires.forEach((w) => w.close());
      open = false;
      channel.close();
    },
  };
}

const hostNearby = (code: string, ears: Ears): (() => void) => openChannel(code, 'host', ears).stop;

function seekNearby(code: string, ears: Ears): () => void {
  const channel = openChannel(code, 'guest', ears);
  channel.say({});
  return channel.stop;
}

// ---- Other devices ----

/** Where screens find each other. PeerJS's free public server unless the build names another. */
function serverOptions(): PeerOptions {
  const own = import.meta.env.VITE_LOOKOUT_SERVER as string | undefined;
  if (!own) return { debug: 0 };
  const u = new URL(own);
  const secure = u.protocol === 'https:';
  return { debug: 0, host: u.hostname, port: Number(u.port) || (secure ? 443 : 80), path: u.pathname, secure };
}

function wireOf(conn: DataConnection, ears: Ears): void {
  const wire: Wire = {
    patience: 12_000,
    send: (d) => {
      if (conn.open) conn.send(d);
    },
    close: () => conn.close(),
  };
  conn.on('open', () => ears.open(wire));
  conn.on('data', (d) => ears.data(wire, d));
  conn.on('close', () => ears.closed(wire));
  conn.on('error', () => ears.closed(wire));
}

function hostOnline(code: string, ears: Ears, trouble: (what: Trouble | null) => void): () => void {
  let peer: Peer | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let wait = RETRY;
  let stopped = false;
  const again = () => {
    if (stopped) return;
    clearTimeout(timer);
    timer = setTimeout(() => void begin(), wait);
    wait = Math.min(30_000, wait * 1.6);
  };
  const begin = async () => {
    peer?.destroy();
    peer = null;
    try {
      const { Peer } = await import('peerjs');
      if (stopped) return;
      const p = (peer = new Peer(PEER_PREFIX + code, serverOptions()));
      p.on('open', () => {
        wait = RETRY;
        trouble(null);
      });
      p.on('connection', (conn) => wireOf(conn, ears));
      // Losing the server does not end a game in progress; it only stops new arrivals.
      p.on('disconnected', () => {
        if (!stopped && p === peer && !p.destroyed) setTimeout(() => !stopped && !p.destroyed && p.disconnected && p.reconnect(), RETRY);
      });
      p.on('error', (e) => {
        if (stopped || p !== peer) return;
        if (e.type !== 'unavailable-id') trouble('offline');
        if (p.destroyed || !p.open) again();
      });
    } catch {
      trouble('offline');
      again();
    }
  };
  void begin();
  return () => {
    stopped = true;
    clearTimeout(timer);
    peer?.destroy();
  };
}

function seekOnline(code: string, ears: Ears, failed: (what: Trouble) => void): () => void {
  let peer: Peer | null = null;
  let stopped = false;
  let linked = false;
  const fail = (what: Trouble) => {
    if (stopped || linked) return;
    linked = true; // Report once.
    failed(what);
  };
  // Some networks drop the introduction without a word.
  const timer = setTimeout(() => fail('not-found'), 15_000);
  void (async () => {
    try {
      const { Peer } = await import('peerjs');
      if (stopped) return;
      const p = (peer = new Peer(serverOptions()));
      p.on('open', () => {
        const conn = p.connect(PEER_PREFIX + code, { reliable: true, serialization: 'json' });
        wireOf(conn, { ...ears, open: (w) => ((linked = true), clearTimeout(timer), ears.open(w)) });
      });
      p.on('error', (e) => fail(e.type === 'peer-unavailable' ? 'not-found' : 'offline'));
    } catch {
      fail('offline');
    }
  })();
  return () => {
    stopped = true;
    clearTimeout(timer);
    peer?.destroy();
  };
}
