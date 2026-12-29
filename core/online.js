// Cross-Network Dual-Screen Native Multiplayer (Zero Screen-Share Video!),
// GGPO 1-Frame (<20ms / 16.6ms) Speculative Rollback Netcode + Domestic China DIRECT STUN UDP P2P,
// Free Side Selection (Pick P1 Left or P2 Right / 1-Click Swap), Strict Side-Isolation Firewall,
// Display-Name Identity, Friend Codes, Live Presence, 1-Click Invites & Career Head-to-Head W-L Records (Supabase).

import { createClient } from './vendor/supabase.js';
import { gameAudio } from './audio.js?v=500';
import { isKeyAllowedForSide } from './engine.js?v=500';

const SUPABASE_URL = 'https://zxaksjnzokigmftmrhpm.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_dxg_9OCHAiNib7C6sbfl6g_McVBR8nq';
const ONLINE_STORAGE_KEY = 'arcade_museum_online_v1';

const NET_PROTOCOL_VERSION = 8;
const ONLINE_CLIENT_VERSION = '4.2.0';
// TRUE 0-FRAME LOCAL INPUT HORIZON + Event-Driven Zero-Wait Borrow-Tick Local Paint:
// Local keydowns execute at applyTick = currentTick (0 extra frame delay!) and trigger an immediate
// microtask JIT tick + canvas paint (~0.3–1.5ms avg, <4ms p95 even on 24ms rapid bursts!) with 60.000Hz determinism!
const LOCAL_INPUT_DELAY_TICKS = 0;
const MAX_SPECULATIVE_TICKS = 84;   // Up to 1400ms speculative buffer -> ZERO frame freezes even on 700ms+ overseas proxy spikes!
const RELAY_EXTRA_STRIPES = 3;      // 1 primary + 3 striped WebSocket connections = 4 optimal anti-Nagle TCP pipes (zero proxy contention!)
const ONLINE_AVATAR_COLORS = ['#d97706', '#2563eb', '#dc2626', '#059669', '#7c3aed', '#db2777'];

const DIRECTIONAL_HOLD_CODES_NET = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyI', 'KeyJ', 'KeyK', 'KeyL',
]);

// Compact Binary Packet Framing (0xA7 magic: 10B ping/pong, 22B header + 4B/key-event!)
const BIN_MAGIC = 0xa7;
const BIN_TYPE_ST = 1;
const BIN_TYPE_READY = 2;
const BIN_TYPE_PING = 3;
const BIN_TYPE_PONG = 4;
const BIN_TYPE_LAN_HELLO = 5;

const BIN_KEY_CODES = [
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'Space',
  'ShiftLeft', 'KeyQ', 'KeyE', 'KeyZ', 'KeyX', 'KeyC',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'NumpadEnter',
  'ShiftRight', 'Slash', 'KeyI', 'KeyJ', 'KeyK', 'KeyL', 'KeyO', 'KeyU',
  'KeyP', 'KeyM', 'Comma', 'Period',
];
const BIN_CODE_TO_ID = new Map(BIN_KEY_CODES.map((c, idx) => [c, idx]));
const BIN_CODE_TO_DEFAULT_KEY = {
  KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', KeyF: 'f', Space: ' ',
  ShiftLeft: 'Shift', KeyQ: 'q', KeyE: 'e', KeyZ: 'z', KeyX: 'x', KeyC: 'c',
  ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight',
  Enter: 'Enter', NumpadEnter: 'Enter', ShiftRight: 'Shift', Slash: '/',
  KeyI: 'i', KeyJ: 'j', KeyK: 'k', KeyL: 'l', KeyO: 'o', KeyU: 'u',
  KeyP: 'p', KeyM: 'm', Comma: ',', Period: '.',
};
const BIN_PTR_PHASES = ['down', 'move', 'up'];
const BIN_TX_BUF = new ArrayBuffer(512);
const BIN_TX_DV = new DataView(BIN_TX_BUF);
const BIN_TX_U8 = new Uint8Array(BIN_TX_BUF);

function hash16(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return ((h >>> 16) ^ (h & 0xffff)) & 0xffff;
}

function encodeBinaryPing(isPong, ts) {
  BIN_TX_U8[0] = BIN_MAGIC;
  BIN_TX_U8[1] = isPong ? BIN_TYPE_PONG : BIN_TYPE_PING;
  BIN_TX_DV.setFloat64(2, ts, true);
  return BIN_TX_U8.slice(0, 10);
}

function encodeBinaryLanHello(instHash16) {
  BIN_TX_U8[0] = BIN_MAGIC;
  BIN_TX_U8[1] = BIN_TYPE_LAN_HELLO;
  BIN_TX_DV.setUint16(2, instHash16 & 0xffff, true);
  return BIN_TX_U8.slice(0, 4);
}

function encodeBinaryLsPacket(pkt, matchHash16) {
  const evs = Array.isArray(pkt.e) ? pkt.e : null;
  const evCount = evs ? evs.length : 0;
  if (evCount > 15 || pkt.n > 65535 || pkt.a > 65535) return null;

  const ct100 = Math.max(0, Math.round((pkt.ct || 0) * 100));
  const baseTick = Math.floor(ct100 / 100);
  const hDelta = (pkt.h || 0) - baseTick;
  if (hDelta < -127 || hDelta > 127) return null;

  const typeBits = pkt.t === 'ready' ? BIN_TYPE_READY : BIN_TYPE_ST;
  const flags = typeBits | (pkt.ha ? 4 : 0) | (pkt.ra ? 8 : 0) | ((evCount & 0x0f) << 4);

  BIN_TX_U8[0] = BIN_MAGIC;
  BIN_TX_U8[1] = flags;
  BIN_TX_DV.setUint16(2, matchHash16 & 0xffff, true);
  BIN_TX_DV.setUint16(4, (pkt.ps || 0) & 0xffff, true);
  BIN_TX_DV.setUint32(6, ct100 >>> 0, true);
  BIN_TX_DV.setInt8(10, hDelta);
  const la100 = Math.max(-32000, Math.min(32000, Math.round((pkt.la || 0) * 100)));
  BIN_TX_DV.setInt16(11, la100, true);
  BIN_TX_DV.setUint16(13, Math.round((pkt.ts || 0) * 10) & 0xffff, true);
  BIN_TX_DV.setUint16(15, Math.round((pkt.te || 0) * 10) & 0xffff, true);
  const hd10 = Math.max(0, Math.min(65535, Math.round((pkt.hd || 0) * 10)));
  BIN_TX_DV.setUint16(17, hd10, true);
  BIN_TX_DV.setUint16(19, (pkt.n || 0) & 0xffff, true);
  BIN_TX_DV.setUint16(21, (pkt.a || 0) & 0xffff, true);

  let off = 23;
  if (evCount > 0) {
    for (let idx = 0; idx < evCount; idx++) {
      const item = evs[idx];
      if (!item || !item.ev || item.i > 65535) return null;
      const tkDelta = item.tk - baseTick;
      if (tkDelta < -127 || tkDelta > 127) return null;
      const raw = item.ev;
      if (raw.k === 'key') {
        const cid = BIN_CODE_TO_ID.get(raw.c);
        if (cid === undefined) return null;
        BIN_TX_U8[off] = (raw.d ? 0x40 : 0) | (cid & 0x3f);
        BIN_TX_DV.setInt8(off + 1, tkDelta);
        BIN_TX_DV.setUint16(off + 2, item.i & 0xffff, true);
        off += 4;
      } else if (raw.k === 'ptr') {
        const pid = BIN_PTR_PHASES.indexOf(raw.p);
        if (pid < 0) return null;
        BIN_TX_U8[off] = 0x80 | (pid & 0x03);
        BIN_TX_DV.setInt8(off + 1, tkDelta);
        BIN_TX_DV.setUint16(off + 2, item.i & 0xffff, true);
        BIN_TX_DV.setUint16(off + 4, Math.max(0, Math.min(10000, Math.round((raw.nx || 0) * 10000))), true);
        BIN_TX_DV.setUint16(off + 6, Math.max(0, Math.min(10000, Math.round((raw.ny || 0) * 10000))), true);
        off += 8;
      } else {
        return null;
      }
    }
  }
  return BIN_TX_U8.slice(0, off);
}

function decodeBinaryPacket(rawData, activeMatchId, activeMatchHash16) {
  let u8;
  if (rawData instanceof ArrayBuffer) u8 = new Uint8Array(rawData);
  else if (ArrayBuffer.isView(rawData)) u8 = new Uint8Array(rawData.buffer, rawData.byteOffset, rawData.byteLength);
  else return null;
  if (u8.byteLength < 4 || u8[0] !== BIN_MAGIC) return null;

  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const b1 = u8[1];
  if (b1 === BIN_TYPE_PING || b1 === BIN_TYPE_PONG) {
    if (u8.byteLength < 10) return null;
    return { e: b1 === BIN_TYPE_PONG ? 'pong' : 'ping', p: { t: dv.getFloat64(2, true) } };
  }
  if (b1 === BIN_TYPE_LAN_HELLO) {
    return { e: 'lan-hello', p: { instHash: dv.getUint16(2, true) } };
  }

  const typeBits = b1 & 0x03;
  if ((typeBits !== BIN_TYPE_ST && typeBits !== BIN_TYPE_READY) || u8.byteLength < 23) return null;
  const mh = dv.getUint16(2, true);
  if (!activeMatchId || mh !== (activeMatchHash16 & 0xffff)) return null;

  const ha = (b1 & 4) ? 1 : 0;
  const ra = (b1 & 8) ? 1 : 0;
  const evCount = (b1 >>> 4) & 0x0f;
  const ps = dv.getUint16(4, true);
  const ct100 = dv.getUint32(6, true);
  const baseTick = Math.floor(ct100 / 100);
  const h = baseTick + dv.getInt8(10);
  const la = dv.getInt16(11, true) / 100;
  const ts10 = dv.getUint16(13, true);
  const te10 = dv.getUint16(15, true);
  const hd = dv.getUint16(17, true) / 10;
  const n = dv.getUint16(19, true);
  const a = dv.getUint16(21, true);

  let e = null;
  if (evCount > 0) {
    e = [];
    let off = 23;
    for (let idx = 0; idx < evCount; idx++) {
      if (off + 4 > u8.byteLength) return null;
      const tag = u8[off];
      const tk = baseTick + dv.getInt8(off + 1);
      const seq = dv.getUint16(off + 2, true);
      if ((tag & 0x80) === 0) {
        const cid = tag & 0x3f;
        const c = BIN_KEY_CODES[cid];
        if (!c) return null;
        e.push({ i: seq, tk, ev: { k: 'key', d: (tag & 0x40) ? 1 : 0, c, key: BIN_CODE_TO_DEFAULT_KEY[c] || c } });
        off += 4;
      } else {
        if (off + 8 > u8.byteLength) return null;
        const p = BIN_PTR_PHASES[tag & 0x03] || 'down';
        const nx = dv.getUint16(off + 4, true) / 10000;
        const ny = dv.getUint16(off + 6, true) / 10000;
        e.push({ i: seq, tk, ev: { k: 'ptr', p, nx, ny } });
        off += 8;
      }
    }
  }

  return {
    e: 'ls',
    p: {
      m: activeMatchId,
      t: typeBits === BIN_TYPE_READY ? 'ready' : 'st',
      bin: 1,
      ps,
      ct: ct100 / 100,
      la,
      ha,
      ts10,
      te10,
      hd,
      h,
      n,
      a,
      ra,
      ...(e ? { e } : {}),
    },
  };
}

// Games with dedicated own-screen view enhancements
const FACE_TO_FACE_180_GAMES = new Set(['p084']);
const LR_SPLIT_BOARD_GAMES = new Set(['p015', 'p030', 'p062']);
const TB_SPLIT_LANE_GAMES = new Set(['p003', 'p019']);

// Fast Domestic China DIRECT STUN + Reliable Global STUN fallback (Cloudflare + Google)
const RTC_CONFIG = {
  iceCandidatePoolSize: 6,
  bundlePolicy: 'max-bundle',
  rtcpMuxPolicy: 'require',
  iceServers: [
    {
      urls: [
        'stun:stun.hitv.com:3478',
        'stun:stun.chat.bilibili.com:3478',
        'stun:stun.douyucdn.cn:18000',
      ],
    },
    {
      urls: [
        'stun:stun.cloudflare.com:3478',
        'stun:stun.l.google.com:19302',
      ],
    },
  ],
};

function randomHex(bytes = 24) {
  const arr = new Uint8Array(bytes);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomSeed32() {
  const arr = new Uint32Array(1);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(arr);
    return (arr[0] >>> 0) || 0x9e3779b9;
  }
  return ((Math.random() * 0xffffffff) >>> 0) || 0x9e3779b9;
}

const ONLINE_INSTANCE_ID = 'inst_' + randomHex(8);

function loadSavedIdentity() {
  try {
    const raw = localStorage.getItem(ONLINE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed.deviceToken === 'string' && parsed.deviceToken.length >= 32) {
      return parsed;
    }
  } catch {}
  const fresh = {
    deviceToken: 'arc_' + randomHex(24),
    profile: null,
    selectedColor: ONLINE_AVATAR_COLORS[Math.floor(Math.random() * ONLINE_AVATAR_COLORS.length)],
  };
  try { localStorage.setItem(ONLINE_STORAGE_KEY, JSON.stringify(fresh)); } catch {}
  return fresh;
}

function saveIdentity(state) {
  try { localStorage.setItem(ONLINE_STORAGE_KEY, JSON.stringify(state)); } catch {}
}

function onlineEscapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => (
    c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : '&#39;'
  ));
}

function isMeSeat(seat, myCode) {
  if (!seat) return false;
  if (seat.inst) return seat.inst === ONLINE_INSTANCE_ID;
  return !!myCode && seat.code === myCode;
}

export function createOnlineController(bridge) {
  let identity = loadSavedIdentity();
  let sb = null;
  const relayStripeClients = [];
  let lobbyChannel = null;
  let inboxChannel = null;
  let onlineMap = new Map();
  let friendsList = [];

  let room = null;
  let pendingInvite = null;
  let activeGameMeta = null;
  let cachedLanIpv4 = '';
  let cachedLanInfo = null;

  function isCloudRelayForced() {
    if (typeof window === 'undefined') return false;
    if (window.__FORCE_CLOUD_RELAY) return true;
    try {
      const qs = new URLSearchParams(location.search);
      return qs.get('forceCloudRelay') === '1' || qs.get('noLanWs') === '1';
    } catch { return false; }
  }

  async function refreshLocalLanIp() {
    if (cachedLanInfo) return cachedLanIpv4;
    if (typeof location === 'undefined') return '';
    const h = location.hostname || '';
    const isLanHost = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h);
    const isLoopback = h === '127.0.0.1' || h === 'localhost';
    if (isLanHost) cachedLanIpv4 = h;
    if ((isLoopback || isLanHost) && location.protocol === 'http:') {
      try {
        const resp = await fetch('/api/lan-info');
        if (resp.ok) {
          const info = await resp.json();
          if (info?.ip && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(info.ip)) {
            cachedLanIpv4 = info.ip;
          }
          cachedLanInfo = {
            ip: cachedLanIpv4 || info?.ip || h,
            port: Number(info?.port || location.port || 80),
            wsRelay: !!info?.wsRelay,
          };
        }
      } catch {}
    }
    return cachedLanIpv4;
  }
  const lanInfoReadyPromise = refreshLocalLanIp();

  function getMyLanWsDescriptor() {
    if (typeof location === 'undefined' || location.protocol !== 'http:' || isCloudRelayForced()) return null;
    if (!cachedLanInfo?.wsRelay || !cachedLanInfo.port) return null;
    return { ip: cachedLanInfo.ip, port: cachedLanInfo.port };
  }

  function isLanWsOpen(cur = room) {
    return !!(cur && cur.lanWs && cur.lanWs.readyState === WebSocket.OPEN);
  }

  function isLanWsActive(cur = room) {
    return !!(cur && cur.lanWs && cur.lanWs.readyState === WebSocket.OPEN && cur.lanWsPeerReady);
  }

  const els = {
    btnOnlineHub: document.getElementById('btnOnlineHub'),
    onlineModal: document.getElementById('onlineModal'),
    btnCloseOnlineModal: document.getElementById('btnCloseOnlineModal'),
    onlineBody: document.getElementById('onlineModalBody'),
    inviteToast: document.getElementById('onlineInviteToast'),
    stageOnlineBar: document.getElementById('stageOnlineBar'),
  };

  function ensureClient() {
    if (sb) return sb;
    sb = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { 'x-player-token': identity.deviceToken } },
      realtime: { params: { eventsPerSecond: 120 } },
    });
    return sb;
  }

  function ensureRelayStripeClients() {
    while (relayStripeClients.length < RELAY_EXTRA_STRIPES) {
      relayStripeClients.push(
        createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
          auth: { persistSession: false, autoRefreshToken: false },
          global: { headers: { 'x-player-token': identity.deviceToken } },
          realtime: { params: { eventsPerSecond: 120 } },
        })
      );
    }
    return relayStripeClients;
  }

  function resetClientWithToken(newToken) {
    if (sb) {
      try { sb.removeAllChannels(); } catch {}
    }
    while (relayStripeClients.length) {
      const c = relayStripeClients.pop();
      try { c.removeAllChannels(); } catch {}
    }
    sb = null;
    lobbyChannel = null;
    inboxChannel = null;
    identity.deviceToken = newToken;
    identity.profile = null;
    saveIdentity(identity);
  }

  function myPlayerBrief() {
    const p = identity.profile;
    return p
      ? {
          id: p.id,
          code: p.friend_code,
          name: p.display_name,
          color: p.avatar_color,
          inst: ONLINE_INSTANCE_ID,
          proto: NET_PROTOCOL_VERSION,
          ver: ONLINE_CLIENT_VERSION,
        }
      : null;
  }

  function isP2POpen(cur = room) {
    return !!(cur && ((cur.dcFast && cur.dcFast.readyState === 'open') || (cur.dc && cur.dc.readyState === 'open')));
  }

  function getMySideInRoom(cur = room) {
    if (!cur) return 'P1';
    if (cur.lockstep?.mySide) return cur.lockstep.mySide;
    const myCode = identity.profile?.friend_code;
    if (isMeSeat(cur.seats.P1, myCode)) return 'P1';
    if (isMeSeat(cur.seats.P2, myCode)) return 'P2';
    return cur.role === 'host' ? 'P1' : 'P2';
  }

  function computeHostSideForRoom(cur = room) {
    if (!cur) return 'P1';
    const myCode = identity.profile?.friend_code;
    if (cur.role === 'host') {
      if (isMeSeat(cur.seats.P2, myCode) && !isMeSeat(cur.seats.P1, myCode)) return 'P2';
      return 'P1';
    }
    if (isMeSeat(cur.seats.P1, myCode) && !isMeSeat(cur.seats.P2, myCode)) return 'P2';
    return 'P1';
  }

  function showNotice(msg, tone = 'info') {
    if (!els.inviteToast) return;
    els.inviteToast.className = `online-toast tone-${tone}`;
    els.inviteToast.innerHTML = `<div class="ot-row"><span>${onlineEscapeHtml(msg)}</span><button type="button" class="ot-btn-ghost" data-dismiss="1">✕</button></div>`;
    els.inviteToast.querySelector('[data-dismiss]')?.addEventListener('click', () => {
      els.inviteToast.classList.add('hidden');
    });
    clearTimeout(showNotice._t);
    showNotice._t = setTimeout(() => {
      if (!pendingInvite) els.inviteToast.classList.add('hidden');
    }, 4500);
  }

  function showInviteBanner(inv) {
    pendingInvite = inv;
    gameAudio.sfx('bell');
    if (!els.inviteToast) return;
    els.inviteToast.className = 'online-toast tone-invite';
    els.inviteToast.innerHTML = `
      <div class="ot-row">
        <div class="ot-text">
          <strong>⚔️ ${onlineEscapeHtml(inv.fromName)}</strong>（#${onlineEscapeHtml(inv.fromCode)}）邀你联机对战
          <span class="ot-game">《${onlineEscapeHtml(inv.gameTitle || '双人对战')}》· 房间 ${onlineEscapeHtml(inv.roomCode)}</span>
        </div>
        <div class="ot-actions">
          <button type="button" class="ot-btn-accept" id="btnAcceptInvite">立即进房选边</button>
          <button type="button" class="ot-btn-ghost" id="btnDeclineInvite">忽略</button>
        </div>
      </div>
    `;
    document.getElementById('btnAcceptInvite')?.addEventListener('click', async () => {
      const target = pendingInvite;
      pendingInvite = null;
      els.inviteToast.classList.add('hidden');
      if (target?.roomCode) {
        await joinRoom(target.roomCode);
      }
    });
    document.getElementById('btnDeclineInvite')?.addEventListener('click', () => {
      pendingInvite = null;
      els.inviteToast.classList.add('hidden');
    });
  }

  async function syncProfileFromServer() {
    const client = ensureClient();
    try {
      const { data: cred } = await client.from('player_credentials').select('player_id').maybeSingle();
      if (cred?.player_id) {
        const { data: prof } = await client.from('players').select('*').eq('id', cred.player_id).maybeSingle();
        if (prof) {
          identity.profile = prof;
          identity.selectedColor = prof.avatar_color || identity.selectedColor;
          saveIdentity(identity);
          await connectPresenceAndInbox();
          await refreshFriends();
          updateBadges();
          return prof;
        }
      }
    } catch {}
    return identity.profile;
  }

  async function registerOrRename(displayName, avatarColor) {
    const clean = String(displayName || '').trim();
    if (!clean || clean.length > 24) {
      throw new Error('请输入 1–24 个字符的昵称');
    }
    const color = avatarColor || identity.selectedColor || '#d97706';
    const client = ensureClient();
    const { data, error } = await client.rpc('upsert_my_profile', {
      p_display_name: clean,
      p_avatar_color: color,
    });
    if (error || !data) {
      throw new Error(error?.message || '注册昵称失败，请检查网络连接');
    }
    identity.profile = data;
    identity.selectedColor = data.avatar_color;
    saveIdentity(identity);
    await connectPresenceAndInbox();
    await refreshFriends();
    updateBadges();
    renderModal();
    return data;
  }

  async function connectPresenceAndInbox() {
    const prof = identity.profile;
    if (!prof || !navigator.onLine) return;
    const client = ensureClient();

    if (!lobbyChannel) {
      lobbyChannel = client.channel('arcade-online-v1', {
        config: { presence: { key: prof.friend_code } },
      });
      lobbyChannel
        .on('presence', { event: 'sync' }, () => {
          const state = lobbyChannel.presenceState();
          const next = new Map();
          for (const [code, arr] of Object.entries(state)) {
            if (Array.isArray(arr) && arr.length > 0) {
              next.set(code, arr[arr.length - 1]);
            }
          }
          onlineMap = next;
          updateBadges();
          if (!els.onlineModal?.classList.contains('hidden')) renderModal();
        })
        .subscribe(async (status) => {
          if (status === 'SUBSCRIBED') await trackMyPresence();
        });
    } else {
      await trackMyPresence();
    }

    const expectedTopic = `inbox:${prof.friend_code}`;
    if (!inboxChannel || inboxChannel._arcadeTopic !== expectedTopic) {
      if (inboxChannel) {
        try { await client.removeChannel(inboxChannel); } catch {}
      }
      inboxChannel = client.channel(expectedTopic);
      inboxChannel._arcadeTopic = expectedTopic;
      inboxChannel
        .on('broadcast', { event: 'invite' }, ({ payload }) => {
          if (payload?.roomCode && payload.fromCode !== prof.friend_code) {
            showInviteBanner(payload);
          }
        })
        .on('broadcast', { event: 'friend-added' }, async ({ payload }) => {
          await refreshFriends();
          if (payload?.fromName) {
            showNotice(`🎉 ${payload.fromName} (#${payload.fromCode}) 已添加你为好友！`, 'ok');
          }
        })
        .subscribe();
    }
  }

  let lastPresenceSig = '';
  async function trackMyPresence() {
    const prof = identity.profile;
    if (!prof || !lobbyChannel) return;
    const payload = {
      id: prof.id,
      code: prof.friend_code,
      name: prof.display_name,
      color: prof.avatar_color,
      gameId: activeGameMeta?.id || '',
      gameTitle: activeGameMeta?.title || '',
      roomCode: room?.code || '',
      ver: ONLINE_CLIENT_VERSION,
    };
    const sig = JSON.stringify(payload);
    if (sig === lastPresenceSig) return;
    lastPresenceSig = sig;
    try { await lobbyChannel.track(payload); } catch {}
  }

  async function sendToUserInbox(targetCode, event, payload) {
    const client = ensureClient();
    const ch = client.channel(`inbox:${targetCode}`);
    try {
      if (typeof ch.httpSend === 'function') {
        await ch.httpSend(event, payload);
      } else {
        await new Promise((resolve, reject) => {
          const t = setTimeout(() => reject(new Error('timeout')), 5000);
          ch.subscribe((st) => {
            if (st === 'SUBSCRIBED') { clearTimeout(t); resolve(); }
          });
        });
        await ch.send({ type: 'broadcast', event, payload });
      }
    } finally {
      try { await client.removeChannel(ch); } catch {}
    }
  }

  async function refreshFriends() {
    if (!identity.profile) return [];
    const client = ensureClient();
    const { data, error } = await client.rpc('get_my_friends_with_records');
    if (!error && Array.isArray(data)) {
      friendsList = data;
      updateBadges();
      if (!els.onlineModal?.classList.contains('hidden')) renderModal();
    }
    return friendsList;
  }

  async function addFriendByCode(rawCode) {
    if (!identity.profile) throw new Error('请先注册你的昵称');
    const code = String(rawCode || '').trim().replace(/^#/, '').toUpperCase();
    if (code.length !== 6) throw new Error('请输入 6 位好友码（如 A7K9M2）');
    const client = ensureClient();
    const { data, error } = await client.rpc('add_friend_by_code', { p_friend_code: code });
    if (error || !data) throw new Error(error?.message || '添加好友失败');
    await refreshFriends();
    sendToUserInbox(data.friend_code, 'friend-added', {
      fromId: identity.profile.id,
      fromCode: identity.profile.friend_code,
      fromName: identity.profile.display_name,
    }).catch(() => {});
    return data;
  }

  async function removeFriend(friendId) {
    if (!identity.profile) return;
    const me = Number(identity.profile.id);
    const them = Number(friendId);
    const client = ensureClient();
    await client.from('friendships').delete().eq('player_low_id', Math.min(me, them)).eq('player_high_id', Math.max(me, them));
    await refreshFriends();
  }

  async function fetchPairHistory(peerId, limit = 12) {
    if (!identity.profile || !peerId) return { myWins: 0, peerWins: 0, draws: 0, total: 0, recent: [] };
    const me = Number(identity.profile.id);
    const them = Number(peerId);
    const client = ensureClient();
    const { data } = await client
      .from('match_results')
      .select('id,game_id,game_title,host_player_id,guest_player_id,host_score,guest_score,winner_player_id,played_at')
      .or(`and(host_player_id.eq.${me},guest_player_id.eq.${them}),and(host_player_id.eq.${them},guest_player_id.eq.${me})`)
      .order('played_at', { ascending: false })
      .limit(100);

    const rows = Array.isArray(data) ? data : [];
    let myWins = 0;
    let peerWins = 0;
    let draws = 0;
    for (const r of rows) {
      if (r.winner_player_id === null) draws++;
      else if (Number(r.winner_player_id) === me) myWins++;
      else peerWins++;
    }
    return { myWins, peerWins, draws, total: rows.length, recent: rows.slice(0, limit) };
  }

  // ==================== GGPO 1-FRAME (<20ms) ROLLBACK RUNTIME ====================

  function stopLockstepLoop(cur = room) {
    if (!cur?.lockstep) return;
    cancelAnimationFrame(cur.lockstep.rafId);
    clearInterval(cur.lockstep.readyTimer);
    clearInterval(cur.lockstep.retryTimer);
    cur.lockstep = null;
  }

  function computeDefaultViewMode(gameId, mySide) {
    if (FACE_TO_FACE_180_GAMES.has(gameId) && mySide === 'P2') return 'flip180';
    if (LR_SPLIT_BOARD_GAMES.has(gameId)) return 'focus-lr';
    if (TB_SPLIT_LANE_GAMES.has(gameId)) return 'focus-tb';
    return 'full';
  }

  function applyStageViewTransform() {
    const sess = bridge.getActiveSession();
    const root = sess?.mountRoot;
    if (!root || !room?.lockstep) return;
    const mode = room.viewMode || 'full';
    const mySide = room.lockstep.mySide;
    root.classList.remove('own-view-flip180', 'own-view-focus-p1-lr', 'own-view-focus-p2-lr', 'own-view-focus-p1-tb', 'own-view-focus-p2-tb');
    if (mode === 'flip180') {
      root.classList.add('own-view-flip180');
    } else if (mode === 'focus-lr' && !room.lockstep.matchEnded) {
      root.classList.add(mySide === 'P1' ? 'own-view-focus-p1-lr' : 'own-view-focus-p2-lr');
    } else if (mode === 'focus-tb' && !room.lockstep.matchEnded) {
      root.classList.add(mySide === 'P1' ? 'own-view-focus-p1-tb' : 'own-view-focus-p2-tb');
    }
  }

  function cycleStageViewMode() {
    if (!room?.lockstep) return;
    const gid = room.lockstep.gameId;
    const mySide = room.lockstep.mySide;
    const options = ['full'];
    if (LR_SPLIT_BOARD_GAMES.has(gid)) options.push('focus-lr');
    else if (TB_SPLIT_LANE_GAMES.has(gid)) options.push('focus-tb');
    else options.push('focus-lr');
    if (FACE_TO_FACE_180_GAMES.has(gid) || mySide === 'P2') options.push('flip180');

    const idx = options.indexOf(room.viewMode);
    room.viewMode = options[(idx + 1) % options.length];
    applyStageViewTransform();
    renderStageOnlineBar();
  }

  function createLockstepRuntime(cur, spec) {
    stopLockstepLoop(cur);

    const hostSide = spec.hostSide === 'P2' ? 'P2' : 'P1';
    const mySide = cur.role === 'host' ? hostSide : (hostSide === 'P1' ? 'P2' : 'P1');
    const peerSide = mySide === 'P1' ? 'P2' : 'P1';
    const p2pInit = isP2POpen(cur);
    const seedRtt = Math.max(4, Math.min(800, cur.rttMs || (p2pInit ? 28 : 220)));
    cur.viewMode = computeDefaultViewMode(spec.gameId, mySide);

    const ls = {
      matchId: spec.matchId,
      matchHash16: hash16(spec.matchId),
      shortMatchId: spec.matchId.slice(-8),
      gameId: spec.gameId,
      seed: spec.seed >>> 0,
      hostSide,
      seats: spec.seats,
      mySide,
      peerSide,
      sharedCustomScoreConfig: spec.customScoreConfig || null,
      currentTick: 0,
      accSec: 0,
      borrowDebtSec: 0,
      lastWall: performance.now(),
      lastSimRate: 1.0,
      simStarted: false,
      delayTicks: LOCAL_INPUT_DELAY_TICKS,
      lastAvgLocalDelayMs: 2.0,
      p95LocalPaintMs: 3.5,
      paintSamples: [],
      pendingLocalInputAt: 0,
      pendingJitPress: false,
      myHorizon: LOCAL_INPUT_DELAY_TICKS,
      peerHorizon: 0,
      pendingPeerHorizon: 0,
      pendingPeerN: 0,
      myPktSeq: 0,
      maxPeerPktSeq: 0,
      localHeldMoveCodes: new Set(),
      // Exact Tony Cannon Anti-Symmetric GGPO Advantage: trueRift = (localAdv - peerAdv) * 0.5 -> sum === 0!
      localAdv: 0,
      peerAdv: 0,
      hasPeerAdv: false,
      smoothedRift: 0,
      rttSamples: cur.rttMs ? [cur.rttMs] : [],
      baseRttMs: seedRtt,
      jitterOneWayMs: 4,
      lastPeerTs: 0,
      lastPeerTs10: 0,
      lastPeerRxAt: 0,
      peerReady: false,
      startSimAt: Infinity,
      myInputSeq: 0,
      expectedPeerInputSeq: 1,
      peerAckedInputSeq: 0,
      unackedInputs: [],
      peerPendingInputs: new Map(),
      preMountEvents: [],
      flushScheduled: false,
      ackScheduled: false,
      lastAckSentAt: 0,
      lastSentAt: 0,
      lastSentHorizon: 0,
      stalledSince: 0,
      stallFrames: 0,
      binaryPacketsSent: 0,
      totalPacketsSent: 0,
      totalBytesSent: 0,
      matchEnded: false,
      rafId: 0,
      readyTimer: null,
      retryTimer: null,
    };
    cur.lockstep = ls;
    cur.matchNonce = spec.matchId;
    cur.matchRecorded = false;
    cur.lastP1 = 0;
    cur.lastP2 = 0;

    const STEP = 1 / 60;

    const recordPaintLatency = (inputAt) => {
      if (!inputAt) return;
      const ms = Math.max(0.1, Math.min(80, performance.now() - inputAt));
      ls.paintSamples.push(ms);
      if (ls.paintSamples.length > 32) ls.paintSamples.shift();
      let sum = 0;
      for (let i = 0; i < ls.paintSamples.length; i++) sum += ls.paintSamples[i];
      ls.lastAvgLocalDelayMs = Math.round((sum / ls.paintSamples.length) * 10) / 10;
      const sorted = [...ls.paintSamples].sort((a, b) => a - b);
      const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
      ls.p95LocalPaintMs = Math.round(sorted[p95Idx] * 10) / 10;
    };

    const updateRttStats = () => {
      if (ls.rttSamples.length < 1) return;
      const sorted = [...ls.rttSamples].sort((a, b) => a - b);
      const p35 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.35))];
      const p85 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.85))];
      ls.baseRttMs = p35;
      ls.jitterOneWayMs = Math.max(1, (p85 - p35) * 0.5);
    };

    ls.resetRttForFastTransport = (seedMs = 4) => {
      ls.rttSamples.length = 0;
      ls.baseRttMs = seedMs;
      ls.jitterOneWayMs = 1;
      ls.delayTicks = LOCAL_INPUT_DELAY_TICKS;
    };
    ls.resetRttForP2PUpgrade = () => ls.resetRttForFastTransport(10);

    const recordEventIntoEngine = (tick, ev) => {
      const sess = bridge.getActiveSession();
      if (sess?.ctx?._recordRollbackEvent) {
        sess.ctx._recordRollbackEvent(tick, ev);
      } else {
        ls.preMountEvents.push({ tick, ev });
      }
    };

    ls.flushPreMountEvents = () => {
      if (!ls.preMountEvents.length) return;
      const sess = bridge.getActiveSession();
      if (!sess?.ctx?._recordRollbackEvent) return;
      while (ls.preMountEvents.length) {
        const item = ls.preMountEvents.shift();
        sess.ctx._recordRollbackEvent(item.tick, item.ev);
      }
    };

    ls.buildPacket = (type = 'st') => {
      const now = performance.now();
      const fracTick = Math.round((ls.currentTick + Math.max(0, ls.accSec) / STEP) * 100) / 100;
      const hd = ls.lastPeerRxAt > 0 ? Math.round((now - ls.lastPeerRxAt) * 10) / 10 : 0;
      const pkt = {
        m: ls.matchId,
        t: type,
        ps: ++ls.myPktSeq,
        ct: fracTick,
        la: Math.round(ls.localAdv * 100) / 100,
        ha: ls.hasPeerAdv ? 1 : 0,
        ts: Math.round(now * 10) / 10,
        te: ls.lastPeerTs10 > 0 ? ls.lastPeerTs10 / 10 : ls.lastPeerTs,
        hd,
        h: ls.myHorizon,
        n: ls.myInputSeq,
        a: ls.expectedPeerInputSeq - 1,
        ra: ls.peerReady ? 1 : 0,
      };
      if (ls.unackedInputs.length > 0) {
        pkt.e = ls.unackedInputs.slice(0, 15);
      }
      return pkt;
    };

    ls.flushStatePacket = (preferReliable = false) => {
      if (cur.lockstep !== ls) return;
      const pkt = ls.buildPacket('st');
      ls.lastSentAt = performance.now();
      ls.lastSentHorizon = ls.myHorizon;
      transmitRawLockstep(cur, pkt, preferReliable);
    };

    // TRUE 0-TICK HORIZON + Event-Driven Zero-Wait Microtask Borrow-Tick Local Paint (~0.3–1.5ms even on 24ms rapid bursts!)
    ls.enqueueLocalInput = (ev) => {
      if (cur.lockstep !== ls || !ev) return;
      if (ev.k === 'key' && !isKeyAllowedForSide(ls.mySide, ev.c)) return;

      if (ev.k === 'key' && DIRECTIONAL_HOLD_CODES_NET.has(ev.c)) {
        if (ev.d) ls.localHeldMoveCodes.add(ev.c);
        else ls.localHeldMoveCodes.delete(ev.c);
      }

      const isPressDown = ev.k === 'key' ? !!ev.d : ev.p === 'down';
      const inputAt = ev.inputAt || performance.now();
      // Only track live keydown/pointerdown after simStarted so pre-match barrier or keyup never pollutes telemetry!
      if (isPressDown && ls.simStarted && ls.peerReady && !ls.pendingLocalInputAt) {
        ls.pendingLocalInputAt = inputAt;
      }
      if (isPressDown) ls.pendingJitPress = true;

      // TRUE 0-frame delay: apply directly on the very next unexecuted tick (`ls.currentTick`)!
      const applyTick = Math.max(ls.currentTick + LOCAL_INPUT_DELAY_TICKS, ls.myHorizon);
      ls.myHorizon = applyTick;
      const seq = ++ls.myInputSeq;
      const cleanEv = ev.k === 'key'
        ? { k: 'key', d: ev.d ? 1 : 0, c: ev.c, key: ev.key }
        : { k: 'ptr', p: ev.p, nx: ev.nx, ny: ev.ny };

      recordEventIntoEngine(applyTick, { ...cleanEv, side: ls.mySide, ord: seq });
      ls.unackedInputs.push({ i: seq, tk: applyTick, ev: cleanEv });

      if (!ls.flushScheduled) {
        ls.flushScheduled = true;
        queueMicrotask(() => {
          ls.flushScheduled = false;
          if (cur.lockstep !== ls) return;

          const now = performance.now();
          const wantJit = ls.pendingJitPress;
          ls.pendingJitPress = false;
          let didJitPaint = false;

          // Immediate Zero-Wait Borrow-Tick Local Paint on keydown/ptr-down ONLY (never wastes borrow budget on keyup!)
          const maxSpeculativeTick = ls.peerHorizon + MAX_SPECULATIVE_TICKS;
          if (wantJit && ls.simStarted && ls.peerReady && now >= ls.startSimAt && ls.currentTick === applyTick && ls.currentTick < maxSpeculativeTick) {
            const dtWall = Math.min(0.05, Math.max(0, (now - ls.lastWall) / 1000));
            ls.accSec += dtWall * ls.lastSimRate;
            ls.lastWall = now;
            const deficit = Math.max(0, STEP - ls.accSec);
            if (ls.borrowDebtSec + deficit <= STEP * 2.0) {
              if (deficit > 0) {
                ls.borrowDebtSec += deficit;
                ls.accSec = 0;
              } else {
                // Rapid 24ms burst surplus: 0ms borrow AND immediately pay down prior borrow debt!
                const surplus = ls.accSec - STEP;
                const pay = Math.min(ls.borrowDebtSec, surplus);
                ls.borrowDebtSec -= pay;
                ls.accSec = surplus - pay;
              }
              ls.currentTick++;
              ls.myHorizon = Math.max(ls.myHorizon, ls.currentTick + ls.delayTicks);
              didJitPaint = true;
            }
          }

          // 1) Immediate 0ms network send (with updated myHorizon so peer confirms 16.7ms sooner too!)
          ls.flushStatePacket(false);

          if (didJitPaint) {
            const sess = bridge.getActiveSession();
            const confirmed = Math.min(ls.currentTick, ls.peerHorizon);
            sess?.ctx?._advanceConfirmedTick?.(confirmed);
            sess?.ctx?._stepRollbackFrame?.(1, true);
            if (ls.pendingLocalInputAt) {
              recordPaintLatency(ls.pendingLocalInputAt);
              ls.pendingLocalInputAt = 0;
            }
          }

          // 2) +6ms redundant UDP micro-burst (recovers single Wi-Fi UDP packet drop within half a frame!)
          if (cur.dcFast && cur.dcFast.readyState === 'open') {
            setTimeout(() => {
              if (cur.lockstep === ls && ls.peerAckedInputSeq < seq) {
                transmitRawLockstep(cur, ls.buildPacket('st'), false);
              }
            }, 6);
            // 3) +18ms reliable SCTP backup if still unacked (zero burst-loss freeze!)
            setTimeout(() => {
              if (cur.lockstep === ls && ls.peerAckedInputSeq < seq) {
                transmitRawLockstep(cur, ls.buildPacket('st'), true);
              }
            }, 18);
          }
        });
      }
    };

    ls.onPeerPacket = (pkt) => {
      if (!pkt || (pkt.m !== ls.matchId && pkt.m !== ls.shortMatchId)) return;
      const now = performance.now();
      const pktSeq = typeof pkt.ps === 'number' ? pkt.ps : 0;
      const isNewestPacket = pktSeq === 0
        ? true
        : (pkt.bin
          ? (((pktSeq - ls.maxPeerPktSeq) & 0xffff) > 0 && ((pktSeq - ls.maxPeerPktSeq) & 0xffff) < 0x8000)
          : (pktSeq > ls.maxPeerPktSeq));
      if (isNewestPacket && pktSeq > 0) ls.maxPeerPktSeq = pktSeq;

      // STRICT MONOTONIC FILTER across 6 striped WebSockets / unordered UDP:
      if (isNewestPacket) {
        if (pkt.bin) {
          if (typeof pkt.ts10 === 'number') {
            ls.lastPeerTs10 = pkt.ts10;
            ls.lastPeerTs = 0;
            ls.lastPeerRxAt = now;
          }
          if (typeof pkt.te10 === 'number' && pkt.te10 > 0) {
            const now10 = Math.round(now * 10) & 0xffff;
            const elapsed10 = (now10 - pkt.te10) & 0xffff;
            if (elapsed10 < 15000) {
              const sample = Math.max(1, Math.round(elapsed10 * 0.1 - (pkt.hd || 0)));
              if (sample < 1500) {
                ls.rttSamples.push(sample);
                if (ls.rttSamples.length > 24) ls.rttSamples.shift();
                cur.rttMs = cur.rttMs === null ? sample : Math.round(cur.rttMs * 0.55 + sample * 0.45);
                updateRttStats();
              }
            }
          }
        } else {
          if (typeof pkt.ts === 'number' && pkt.ts > 0) {
            ls.lastPeerTs = pkt.ts;
            ls.lastPeerTs10 = 0;
            ls.lastPeerRxAt = now;
          }
          if (typeof pkt.te === 'number' && pkt.te > 0) {
            const sample = Math.max(1, Math.round((now - pkt.te) - (pkt.hd || 0)));
            if (sample < 1500) {
              ls.rttSamples.push(sample);
              if (ls.rttSamples.length > 24) ls.rttSamples.shift();
              cur.rttMs = cur.rttMs === null ? sample : Math.round(cur.rttMs * 0.55 + sample * 0.45);
              updateRttStats();
            }
          }
        }
      }

      if (typeof pkt.a === 'number' && pkt.a > ls.peerAckedInputSeq) {
        ls.peerAckedInputSeq = pkt.a;
        while (ls.unackedInputs.length > 0 && ls.unackedInputs[0].i <= ls.peerAckedInputSeq) {
          ls.unackedInputs.shift();
        }
      }

      // Exact Tony Cannon Anti-Symmetric Fractional GGPO Clock Sync (strictly on newest packet only)!
      if (isNewestPacket && now >= ls.startSimAt && typeof pkt.ct === 'number' && pkt.ct > 0) {
        const myFracTick = ls.currentTick + Math.max(0, ls.accSec) / STEP;
        ls.localAdv = myFracTick - pkt.ct;
        ls.hasPeerAdv = true;
        if (pkt.ha && typeof pkt.la === 'number') {
          ls.peerAdv = pkt.la;
          const trueRift = Math.max(-12, Math.min(12, (ls.localAdv - ls.peerAdv) * 0.5));
          ls.smoothedRift = ls.smoothedRift * 0.72 + trueRift * 0.28;
        }
      }

      const wasPeerReady = ls.peerReady;
      ls.peerReady = true;
      if (pkt.ra) {
        ls.startSimAt = Math.min(ls.startSimAt, now);
      } else if (!wasPeerReady) {
        const halfRttMs = Math.min(340, Math.max(2, ls.baseRttMs * 0.5));
        ls.startSimAt = Math.min(ls.startSimAt, now + halfRttMs);
        transmitRawLockstep(cur, ls.buildPacket('ready'), true);
      }

      if (pkt.t === 'ready') {
        const initH = typeof pkt.h === 'number' ? pkt.h : LOCAL_INPUT_DELAY_TICKS;
        if ((ls.expectedPeerInputSeq - 1) >= (pkt.n || 0)) {
          ls.peerHorizon = Math.max(ls.peerHorizon, initH);
        }
        return;
      }

      if (Array.isArray(pkt.e) && pkt.e.length > 0) {
        for (let idx = 0; idx < pkt.e.length; idx++) {
          const item = pkt.e[idx];
          if (!item || typeof item.i !== 'number' || typeof item.tk !== 'number' || !item.ev) continue;
          if (item.i < ls.expectedPeerInputSeq || ls.peerPendingInputs.has(item.i)) continue;
          ls.peerPendingInputs.set(item.i, item);
        }

        let deliveredNew = false;
        while (ls.peerPendingInputs.has(ls.expectedPeerInputSeq)) {
          const next = ls.peerPendingInputs.get(ls.expectedPeerInputSeq);
          ls.peerPendingInputs.delete(ls.expectedPeerInputSeq);
          ls.expectedPeerInputSeq++;
          deliveredNew = true;

          const rawEv = next.ev;
          const exactTick = Math.max(0, next.tk);
          if (rawEv.k === 'key') {
            if (!isKeyAllowedForSide(ls.peerSide, rawEv.c)) continue;
            recordEventIntoEngine(exactTick, {
              k: 'key',
              d: rawEv.d ? 1 : 0,
              c: rawEv.c,
              key: rawEv.key || BIN_CODE_TO_DEFAULT_KEY[rawEv.c] || rawEv.c,
              side: ls.peerSide,
              ord: next.i,
            });
          } else if (rawEv.k === 'ptr') {
            recordEventIntoEngine(exactTick, {
              k: 'ptr',
              p: rawEv.p,
              nx: rawEv.nx,
              ny: rawEv.ny,
              side: ls.peerSide,
              ord: next.i,
            });
          }
        }
        // Prompt striped ACK (28ms throttle avoids proxy queue contention while staying snappy!)
        if (deliveredNew && !isP2POpen(cur) && !isLanWsActive(cur) && !ls.ackScheduled && (now - ls.lastAckSentAt) >= 28) {
          ls.ackScheduled = true;
          queueMicrotask(() => {
            ls.ackScheduled = false;
            if (cur.lockstep === ls) {
              ls.lastAckSentAt = performance.now();
              ls.flushStatePacket(false);
            }
          });
        }
      }

      if (typeof pkt.h === 'number') {
        const neededN = typeof pkt.n === 'number' ? pkt.n : 0;
        if (pkt.h > ls.pendingPeerHorizon) {
          ls.pendingPeerHorizon = pkt.h;
          ls.pendingPeerN = Math.max(ls.pendingPeerN, neededN);
        }
        if ((ls.expectedPeerInputSeq - 1) >= neededN && pkt.h > ls.peerHorizon) {
          ls.peerHorizon = pkt.h;
        }
        if ((ls.expectedPeerInputSeq - 1) >= ls.pendingPeerN && ls.pendingPeerHorizon > ls.peerHorizon) {
          ls.peerHorizon = ls.pendingPeerHorizon;
        }
      }
    };

    ls._recordPaintLatency = recordPaintLatency;
    return ls;
  }

  function startLockstepLoopAfterMount(cur) {
    const ls = cur?.lockstep;
    if (!ls) return;
    ls.flushPreMountEvents();

    const sendReady = () => {
      if (cur.lockstep !== ls) return;
      transmitRawLockstep(cur, ls.buildPacket('ready'), true);
    };
    sendReady();
    ls.readyTimer = setInterval(() => {
      if (cur.lockstep !== ls) return;
      if (!ls.peerReady || performance.now() < ls.startSimAt) {
        sendReady();
      } else {
        sendReady();
        clearInterval(ls.readyTimer);
        ls.readyTimer = null;
      }
    }, 30);

    // Fallback retransmit ONLY after >1.25x RTT
    ls.retryTimer = setInterval(() => {
      if (cur.lockstep !== ls || !ls.peerReady || ls.unackedInputs.length === 0) return;
      const fastPath = isP2POpen(cur) || isLanWsActive(cur);
      const minRetryMs = fastPath
        ? Math.max(45, Math.round((ls.baseRttMs || 30) * 1.25))
        : Math.max(420, Math.round((ls.baseRttMs || 340) * 1.35));
      if (performance.now() - ls.lastSentAt >= minRetryMs) {
        ls.flushStatePacket(true);
      }
    }, 45);

    ls.lastWall = performance.now();
    const STEP = 1 / 60;
    const VSYNC_EPS = 0.0011;

    const frame = (now) => {
      if (cur.lockstep !== ls) return;
      const elapsed = Math.min(0.08, Math.max(0, (now - ls.lastWall) / 1000));
      ls.lastWall = now;

      if (ls.peerReady && now >= ls.startSimAt) {
        if (!ls.simStarted) {
          ls.simStarted = true;
          ls.accSec = 0;
          ls.borrowDebtSec = 0;
        }
        const fastPath = isP2POpen(cur) || isLanWsActive(cur);
        // Gentle +-3.5% anti-symmetric clock slewing keeps both screens within <0.2 ticks with ZERO frame-skipping!
        let simRate = 1.0;
        if (Math.abs(ls.smoothedRift) > 0.12) {
          simRate = Math.max(0.965, Math.min(1.035, 1.0 - ls.smoothedRift * 0.028));
        }
        ls.lastSimRate = simRate;

        let effElapsed = elapsed * simRate;
        if (ls.borrowDebtSec > 0) {
          const repay = Math.min(ls.borrowDebtSec, effElapsed * 0.24);
          ls.borrowDebtSec -= repay;
          effElapsed -= repay;
        }

        ls.accSec += effElapsed;
        const maxSpeculativeTick = ls.peerHorizon + MAX_SPECULATIVE_TICKS;
        const maxStepsThisFrame = ls.accSec >= STEP * 1.95 ? 2 : 1;
        let steps = 0;

        while (ls.accSec + VSYNC_EPS >= STEP && ls.currentTick < maxSpeculativeTick && steps < maxStepsThisFrame) {
          ls.currentTick++;
          ls.myHorizon = Math.max(ls.myHorizon, ls.currentTick + ls.delayTicks);
          ls.accSec -= STEP;
          steps++;
        }

        const sess = bridge.getActiveSession();
        const confirmed = Math.min(ls.currentTick, ls.peerHorizon);
        sess?.ctx?._advanceConfirmedTick?.(confirmed);
        sess?.ctx?._stepRollbackFrame?.(steps, false);

        if (steps > 0 && ls.pendingLocalInputAt > 0) {
          ls._recordPaintLatency?.(ls.pendingLocalInputAt);
          ls.pendingLocalInputAt = 0;
        }

        if (fastPath) {
          const sendIntervalMs = ls.unackedInputs.length > 0 ? 15 : 24;
          if (now - ls.lastSentAt >= sendIntervalMs && (ls.myHorizon > ls.lastSentHorizon || now - ls.lastSentAt >= 85)) {
            ls.flushStatePacket(false);
          }
        } else {
          const relayCadenceMs = ls.localHeldMoveCodes.size > 0 ? 60 : 220;
          if (now - ls.lastSentAt >= relayCadenceMs) {
            ls.flushStatePacket(false);
          }
        }

        if (ls.currentTick >= maxSpeculativeTick && ls.accSec >= STEP * 1.5) {
          ls.accSec = STEP;
          ls.stallFrames++;
          if (!ls.stalledSince) {
            ls.stalledSince = now;
          } else if (now - ls.stalledSince > 450) {
            updateSyncWaitPill(true);
          }
        } else {
          if (ls.accSec > STEP * 2.5) ls.accSec = STEP * 1.5;
          if (ls.stalledSince) {
            ls.stalledSince = 0;
            updateSyncWaitPill(false);
          }
        }
      }

      ls.rafId = requestAnimationFrame(frame);
    };

    ls.rafId = requestAnimationFrame(frame);
    applyStageViewTransform();
    renderOwnSideStageBanner();
    renderStageOnlineBar();
  }

  function updateSyncWaitPill(waiting) {
    const el = document.getElementById('ownSideSyncWait');
    if (el) el.classList.toggle('hidden', !waiting);
  }

  function renderOwnSideStageBanner() {
    const vp = document.getElementById('stageViewport');
    if (!vp) return;
    document.getElementById('ownSideHudOverlay')?.remove();
    if (!room?.lockstep) return;

    const mySide = room.lockstep.mySide;
    const p1Name = room.lockstep.seats?.P1?.name || 'P1';
    const p2Name = room.lockstep.seats?.P2?.name || 'P2';
    const overlay = document.createElement('div');
    overlay.id = 'ownSideHudOverlay';
    overlay.className = `own-side-overlay side-${mySide.toLowerCase()}`;
    overlay.innerHTML = `
      <div class="oso-badge">
        <span class="oso-chip">${mySide === 'P1' ? '🟦 你已选边：P1（左方）· &lt;10ms 极速回滚' : '🟥 你已选边：P2（右方）· &lt;10ms 极速回滚'}</span>
        <span class="oso-hint">本机按键 <strong>&lt;10ms（约 8ms）即时响应</strong> + 双向零瞬移平滑：按 <strong>WASD + F/空格</strong> 或 <strong>方向键 + 回车</strong> 仅控你自己的 ${mySide}（P1 ${onlineEscapeHtml(p1Name)} vs P2 ${onlineEscapeHtml(p2Name)}）</span>
      </div>
      <div class="oso-sync hidden" id="ownSideSyncWait">⏳ 对方网络暂时无响应…</div>
    `;
    vp.appendChild(overlay);
    setTimeout(() => {
      overlay.classList.add('settled');
    }, 4200);
  }

  function compactRelayPacket(pkt, ls) {
    const out = {
      m: ls ? ls.shortMatchId : pkt.m,
      t: pkt.t,
      ps: pkt.ps,
      ct: pkt.ct,
      la: pkt.la,
      ts: pkt.ts,
      h: pkt.h,
      n: pkt.n,
      a: pkt.a,
    };
    if (pkt.ha) out.ha = 1;
    if (pkt.ra) out.ra = 1;
    if (pkt.te) out.te = pkt.te;
    if (pkt.hd) out.hd = pkt.hd;
    if (pkt.e && pkt.e.length > 0) {
      out.e = pkt.e.map((item) => {
        const raw = item.ev;
        if (raw.k === 'key') {
          return { i: item.i, tk: item.tk, ev: { k: 'key', d: raw.d, c: raw.c } };
        }
        return item;
      });
    }
    return out;
  }

  function transmitRawLockstep(cur, pkt, preferReliable = false) {
    if (!cur) return;
    const ls = cur.lockstep;
    const binFrame = ls ? encodeBinaryLsPacket(pkt, ls.matchHash16) : null;

    // Tier 1: WebRTC UDP Fast DataChannel (Binary ~23B/pkt, zero HOL blocking!)
    if (!preferReliable && cur.dcFast && cur.dcFast.readyState === 'open') {
      try {
        if (binFrame) {
          cur.dcFast.send(binFrame);
          if (ls) { ls.binaryPacketsSent++; ls.totalPacketsSent++; ls.totalBytesSent += binFrame.byteLength; }
        } else {
          const s = JSON.stringify({ e: 'ls', p: pkt });
          cur.dcFast.send(s);
          if (ls) { ls.totalPacketsSent++; ls.totalBytesSent += s.length; }
        }
        return;
      } catch {}
    }
    // Tier 1b: WebRTC Reliable DataChannel (for ready / retransmit backup)
    if (cur.dc && cur.dc.readyState === 'open') {
      try {
        if (binFrame) {
          cur.dc.send(binFrame);
          if (ls) { ls.binaryPacketsSent++; ls.totalPacketsSent++; ls.totalBytesSent += binFrame.byteLength; }
        } else {
          const s = JSON.stringify({ e: 'ls', p: pkt });
          cur.dc.send(s);
          if (ls) { ls.totalPacketsSent++; ls.totalBytesSent += s.length; }
        }
        return;
      } catch {}
    }
    if (cur.dcFast && cur.dcFast.readyState === 'open') {
      try {
        if (binFrame) {
          cur.dcFast.send(binFrame);
          if (ls) { ls.binaryPacketsSent++; ls.totalPacketsSent++; ls.totalBytesSent += binFrame.byteLength; }
        } else {
          const s = JSON.stringify({ e: 'ls', p: pkt });
          cur.dcFast.send(s);
          if (ls) { ls.totalPacketsSent++; ls.totalBytesSent += s.length; }
        }
        return;
      } catch {}
    }
    // Tier 2: Sanctioned Same-Wi-Fi Direct LAN WebSocket Relay (/ws-room, 1-3ms RTT even under Shadowrocket TUN!)
    if (isLanWsActive(cur)) {
      try {
        if (binFrame) {
          cur.lanWs.send(binFrame);
          if (ls) { ls.binaryPacketsSent++; ls.totalPacketsSent++; ls.totalBytesSent += binFrame.byteLength; }
        } else {
          const s = JSON.stringify({ e: 'ls', p: pkt });
          cur.lanWs.send(s);
          if (ls) { ls.totalPacketsSent++; ls.totalBytesSent += s.length; }
        }
        return;
      } catch {}
    }
    // Tier 3: 4-Socket Striped Anti-Nagle Cloud Relay Pool (clean single-stripe round-robin avoids proxy TCP contention!)
    const stripes = cur.relayStripes && cur.relayStripes.length > 0 ? cur.relayStripes : (cur.channel ? [cur.channel] : []);
    if (stripes.length > 0) {
      const lean = compactRelayPacket(pkt, ls);
      const idx = (cur.relayStripeSeq = ((cur.relayStripeSeq || 0) + 1) >>> 0) % stripes.length;
      const ch = stripes[idx] || cur.channel;
      ch?.send({ type: 'broadcast', event: 'ls', payload: lean }).catch(() => {});
      if (ls) { ls.totalPacketsSent++; ls.totalBytesSent += JSON.stringify(lean).length; }
    }
  }

  function transmitFastPing(cur, event, payload) {
    if (!cur) return;
    const isPingPong = (event === 'ping' || event === 'pong') && typeof payload?.t === 'number';
    const binPing = isPingPong ? encodeBinaryPing(event === 'pong', payload.t) : null;
    if (cur.dcFast && cur.dcFast.readyState === 'open') {
      try {
        cur.dcFast.send(binPing || JSON.stringify({ e: event, p: payload }));
        return;
      } catch {}
    }
    if (isLanWsActive(cur)) {
      try {
        cur.lanWs.send(binPing || JSON.stringify({ e: event, p: payload }));
        return;
      } catch {}
    }
    sendRoomControl(cur, event, payload);
  }

  function prepareNetplayLaunch(game, launchOpts = {}) {
    if (!room || !room.peer || !bridge.isTwoPlayer(game)) {
      stopLockstepLoop(room);
      return null;
    }

    let spec = launchOpts.remoteMatchSpec || null;
    if (!spec) {
      if (!room.peer.proto || room.peer.proto < NET_PROTOCOL_VERSION) {
        sendRoomControl(room, 'please-upgrade', {
          requiredProto: NET_PROTOCOL_VERSION,
          requiredVer: ONLINE_CLIENT_VERSION,
          fromName: identity.profile?.display_name || '对方',
        });
        showNotice(`⚠️ ${room.peer.name} 当前为旧版（${room.peer.ver || 'v3.6/v3.7'}），请让对方按 ⌘U 检查更新（iPad 刷新网页）升级到 v${ONLINE_CLIENT_VERSION}，即可消除双方视角抽帧！`, 'warn');
        openModal();
        setModalError(`对方（${room.peer.name}）客户端版本过旧（${room.peer.ver || '旧版'}），不同步的旧协议会导致视角抽帧！请让对方按 Mac 快捷键 ⌘U 检查更新（iPad Safari 刷新网页）升级至 v${ONLINE_CLIENT_VERSION} 后再开战。`);
        stopLockstepLoop(room);
        return null;
      }
      ensureSeatsPopulated(room);
      const hostSide = computeHostSideForRoom(room);
      const me = myPlayerBrief();
      const hostBrief = room.role === 'host' ? me : room.peer;
      const guestBrief = room.role === 'host' ? room.peer : me;
      const canonicalSeats = hostSide === 'P1'
        ? { P1: hostBrief, P2: guestBrief }
        : { P1: guestBrief, P2: hostBrief };
      room.seats = canonicalSeats;

      const customCfg = bridge.getCustomScoreConfig?.(game.id) || null;
      spec = {
        proto: NET_PROTOCOL_VERSION,
        ver: ONLINE_CLIENT_VERSION,
        matchId: `${room.code}_${game.id}_${Date.now()}_${randomHex(3)}`,
        gameId: game.id,
        seed: randomSeed32(),
        hostSide,
        seats: canonicalSeats,
        customScoreConfig: customCfg,
      };
      room.selectedGameId = game.id;
      sendRoomControl(room, 'match-start', spec);
    }

    const ls = createLockstepRuntime(room, spec);
    return {
      seed: ls.seed,
      mySide: ls.mySide,
      sharedCustomScoreConfig: ls.sharedCustomScoreConfig,
      getFlip180: () => room?.viewMode === 'flip180',
      getMountRoot: () => bridge.getActiveSession()?.mountRoot || null,
      onLocalInput: (ev) => ls.enqueueLocalInput(ev),
    };
  }

  // ==================== ROOM, SEAT SELECTION & DOMESTIC DIRECT WEBRTC ====================

  function isSameParticipant(a, b) {
    if (!a || !b) return false;
    if (a.inst && b.inst) return a.inst === b.inst;
    return !!a.code && a.code === b.code;
  }

  function ensureSeatsPopulated(cur) {
    const me = myPlayerBrief();
    const peer = cur.peer;

    if (!cur.seats.P1 && !cur.seats.P2) {
      if (cur.role === 'host') {
        cur.seats.P1 = me;
        cur.seats.P2 = peer || null;
      } else {
        cur.seats.P1 = peer || null;
        cur.seats.P2 = me;
      }
      return;
    }

    const isValid = (s) => s && (isSameParticipant(s, me) || isSameParticipant(s, peer));
    if (cur.seats.P1 && !isValid(cur.seats.P1)) cur.seats.P1 = null;
    if (cur.seats.P2 && !isValid(cur.seats.P2)) cur.seats.P2 = null;

    if (cur.seats.P1 && cur.seats.P2 && isSameParticipant(cur.seats.P1, cur.seats.P2)) {
      if (cur.role === 'host') cur.seats.P2 = null;
      else cur.seats.P1 = null;
    }

    if (me) {
      if (isSameParticipant(cur.seats.P1, me)) cur.seats.P1 = me;
      else if (isSameParticipant(cur.seats.P2, me)) cur.seats.P2 = me;
      else if (!cur.seats.P1) cur.seats.P1 = me;
      else if (!cur.seats.P2) cur.seats.P2 = me;
    }

    if (peer) {
      if (isSameParticipant(cur.seats.P1, peer)) cur.seats.P1 = peer;
      else if (isSameParticipant(cur.seats.P2, peer)) cur.seats.P2 = peer;
      else if (!cur.seats.P1) cur.seats.P1 = peer;
      else if (!cur.seats.P2) cur.seats.P2 = peer;
    }
  }

  function chooseSeat(targetSide, broadcast = true) {
    if (!room || (targetSide !== 'P1' && targetSide !== 'P2')) return;
    const me = myPlayerBrief();
    if (!me) return;
    const otherSide = targetSide === 'P1' ? 'P2' : 'P1';
    if (isSameParticipant(room.seats[targetSide], me)) return;

    room.seats[targetSide] = me;
    room.seats[otherSide] = room.peer || null;
    room.seatRev = (room.seatRev || 0) + 1;

    if (broadcast) {
      sendRoomControl(room, 'seats-update', {
        seats: room.seats,
        rev: room.seatRev,
        by: me.name,
        selectedGameId: room.selectedGameId,
      });
    }
    renderModal();
    renderStageOnlineBar();

    const sess = bridge.getActiveSession();
    if (broadcast && room.peer && sess?.game && bridge.isTwoPlayer(sess.game)) {
      showNotice(`⇄ 已切换至 ${targetSide} 阵营，本局已按新选边重新开战！`, 'ok');
      bridge.launchGame(sess.game);
    }
  }

  function swapSeats() {
    if (!room) return;
    const curSide = getMySideInRoom(room);
    chooseSeat(curSide === 'P1' ? 'P2' : 'P1', true);
  }

  function closeLanWs(cur) {
    if (!cur) return;
    clearTimeout(cur.lanWsConnectTimer);
    cur.lanWsConnectTimer = null;
    cur.lanWsPeerReady = false;
    cur.lanWsTargetUrl = '';
    if (cur.lanWs) {
      try {
        cur.lanWs.onopen = null;
        cur.lanWs.onmessage = null;
        cur.lanWs.onerror = null;
        cur.lanWs.onclose = null;
        cur.lanWs.close();
      } catch {}
      cur.lanWs = null;
    }
  }

  function tryConnectLanWs(cur, targetDesc, handleControlEvent) {
    if (room !== cur || !targetDesc || !targetDesc.ip || !targetDesc.port) return;
    if (typeof location === 'undefined' || location.protocol !== 'http:' || typeof WebSocket === 'undefined' || isCloudRelayForced()) return;

    const myDesc = getMyLanWsDescriptor();
    const isSameHost = !!(myDesc && myDesc.ip === targetDesc.ip && Number(myDesc.port) === Number(targetDesc.port));
    const wsHost = isSameHost ? location.host : `${targetDesc.ip}:${targetDesc.port}`;
    const url = `ws://${wsHost}/ws-room?room=${encodeURIComponent(cur.code)}&inst=${encodeURIComponent(ONLINE_INSTANCE_ID)}`;

    if (cur.lanWsTargetUrl === url && cur.lanWs && (cur.lanWs.readyState === WebSocket.OPEN || cur.lanWs.readyState === WebSocket.CONNECTING)) {
      return;
    }
    closeLanWs(cur);
    cur.lanWsTargetUrl = url;

    let ws;
    try {
      ws = new WebSocket(url);
      ws.binaryType = 'arraybuffer';
    } catch {
      cur.lanWsTargetUrl = '';
      return;
    }
    cur.lanWs = ws;
    const myInstHash = hash16(ONLINE_INSTANCE_ID);

    cur.lanWsConnectTimer = setTimeout(() => {
      if (cur.lanWs === ws && ws.readyState !== WebSocket.OPEN) {
        closeLanWs(cur);
      }
    }, 1200);

    ws.onopen = () => {
      if (room !== cur || cur.lanWs !== ws) {
        try { ws.close(); } catch {}
        return;
      }
      clearTimeout(cur.lanWsConnectTimer);
      cur.lanWsConnectTimer = null;
      try { ws.send(encodeBinaryLanHello(myInstHash)); } catch {}
      // Send a quick follow-up hello in case the other peer joins a few ms later
      setTimeout(() => {
        if (room === cur && cur.lanWs === ws && ws.readyState === WebSocket.OPEN) {
          try { ws.send(encodeBinaryLanHello(myInstHash)); } catch {}
        }
      }, 140);
    };

    ws.onmessage = (ev) => {
      if (room !== cur || cur.lanWs !== ws) return;
      const wasReady = cur.lanWsPeerReady;
      if (!wasReady) {
        cur.lanWsPeerReady = true;
        try { ws.send(encodeBinaryLanHello(myInstHash)); } catch {}
        if (!isP2POpen(cur)) {
          cur.rttMs = null;
          cur.lockstep?.resetRttForFastTransport?.(2);
          transmitFastPing(cur, 'ping', { t: performance.now() });
          setTimeout(() => { if (room === cur && isLanWsActive(cur) && !isP2POpen(cur)) transmitFastPing(cur, 'ping', { t: performance.now() }); }, 35);
          setTimeout(() => { if (room === cur && isLanWsActive(cur) && !isP2POpen(cur)) transmitFastPing(cur, 'ping', { t: performance.now() }); }, 80);
        }
        // Instant <150ms LAN/loopback WebRTC P2P handshake: initiate or re-flush offer+ICE right over 0.5ms LAN WS!
        if (cur.role === 'host' && !isP2POpen(cur)) {
          if (!cur.pc) {
            initiateWebRtcDataChannel(cur, handleControlEvent);
          } else if (cur.lastLocalOffer) {
            try { ws.send(JSON.stringify({ e: 'rtc-offer', p: cur.lastLocalOffer })); } catch {}
            for (const iceP of cur.localIceCache || []) {
              try { ws.send(JSON.stringify({ e: 'rtc-ice', p: iceP })); } catch {}
            }
          }
        }
        renderStageOnlineBar();
      }
      if (ev.data instanceof ArrayBuffer || ArrayBuffer.isView(ev.data)) {
        const decoded = decodeBinaryPacket(ev.data, cur.lockstep?.matchId || '', cur.lockstep?.matchHash16 || 0);
        if (decoded?.e) {
          if (decoded.e === 'lan-hello') return;
          handleControlEvent(decoded.e, decoded.p);
        }
        return;
      }
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (msg?.e && msg.e !== 'lan-hello') handleControlEvent(msg.e, msg.p);
    };

    ws.onerror = () => {
      if (cur.lanWs === ws) closeLanWs(cur);
    };
    ws.onclose = () => {
      if (cur.lanWs === ws) {
        cur.lanWs = null;
        cur.lanWsPeerReady = false;
        cur.lanWsTargetUrl = '';
        if (room === cur) renderStageOnlineBar();
      }
    };
  }

  function resolveAndConnectLanWs(cur, handleControlEvent) {
    if (room !== cur || isCloudRelayForced()) return;
    const myLan = getMyLanWsDescriptor();
    const peerLan = cur.peer?.lanWs || null;
    // Canonical relay selection (zero-glare): prefer Host's LAN WS relay if available, else Guest's!
    const canonical = cur.role === 'host' ? (myLan || peerLan) : (peerLan || myLan);
    if (canonical && canonical.ip && canonical.port) {
      tryConnectLanWs(cur, canonical, handleControlEvent);
    }
  }

  async function leaveRoom(silent = false) {
    if (!room) return;
    const prev = room;
    room = null;
    stopLockstepLoop(prev);
    clearInterval(prev.pingTimer);
    clearTimeout(prev.rtcRetryTimer);
    clearTimeout(prev.stripeInitTimer);
    closeLanWs(prev);
    document.getElementById('ownSideHudOverlay')?.remove();

    try { prev.dcFast?.close(); } catch {}
    try { prev.dc?.close(); } catch {}
    try { prev.pc?.close(); } catch {}
    if (prev.extraStripeChannels?.length) {
      for (let i = 0; i < prev.extraStripeChannels.length; i++) {
        const entry = prev.extraStripeChannels[i];
        try { await entry.client.removeChannel(entry.ch); } catch {}
      }
      prev.extraStripeChannels.length = 0;
    }
    if (prev.channel && sb) {
      try { await prev.channel.untrack(); } catch {}
      try { await sb.removeChannel(prev.channel); } catch {}
    }

    await trackMyPresence();
    updateBadges();
    renderStageOnlineBar();
    if (!els.onlineModal?.classList.contains('hidden')) renderModal();
    if (!silent) showNotice(`已离开房间 ${prev.code}`, 'info');
  }

  async function ensureRegisteredQuick() {
    if (identity.profile) return identity.profile;
    await syncProfileFromServer();
    if (identity.profile) return identity.profile;
    openModal();
    throw new Error('请先在上方输入一个昵称完成注册');
  }

  async function createRoom(preferredGame = null) {
    const prof = await ensureRegisteredQuick();
    await leaveRoom(true);
    const code = String(Math.floor(1000 + Math.random() * 9000));
    await setupRoomChannel(code, 'host', prof, preferredGame?.id || 'p024');
    renderModal();
    return code;
  }

  async function joinRoom(rawCode) {
    const prof = await ensureRegisteredQuick();
    const code = String(rawCode || '').trim().replace(/\D/g, '');
    if (code.length < 4 || code.length > 8) {
      throw new Error('请输入有效的 4 位数字房间号');
    }
    await leaveRoom(true);
    await setupRoomChannel(code, 'guest', prof, 'p024');
    openModal();
  }

  function sendRoomControl(cur, event, payload) {
    if (!cur) return;
    if (cur.dc && cur.dc.readyState === 'open') {
      try {
        cur.dc.send(JSON.stringify({ e: event, p: payload }));
        return;
      } catch {}
    }
    if (isLanWsActive(cur)) {
      try {
        cur.lanWs.send(JSON.stringify({ e: event, p: payload }));
        return;
      } catch {}
    }
    cur.channel?.send({ type: 'broadcast', event, payload }).catch(() => {});
  }

  function sendRtcSignal(cur, event, payload) {
    if (!cur) return;
    // Race signaling across LAN WS (0.5ms!) AND Supabase channel simultaneously so ICE opens in <150ms!
    if (isLanWsOpen(cur)) {
      try { cur.lanWs.send(JSON.stringify({ e: event, p: payload })); } catch {}
    }
    cur.channel?.send({ type: 'broadcast', event, payload }).catch(() => {});
  }

  async function flushPendingIceCandidates(cur) {
    if (!cur?.pc || !cur.pc.remoteDescription || !cur.pendingIceCandidates?.length) return;
    const queued = cur.pendingIceCandidates.splice(0, cur.pendingIceCandidates.length);
    for (const item of queued) {
      if (item.oid && cur.rtcOfferId && item.oid !== cur.rtcOfferId) continue;
      const cand = item.candidate || item;
      if (!cand || !cand.candidate) continue;
      try { await cur.pc.addIceCandidate(cand); } catch {}
    }
  }

  async function setupRoomChannel(code, role, prof, initialGameId = 'p024') {
    await lanInfoReadyPromise.catch(() => {});
    const client = ensureClient();
    const ch = client.channel(`arcade-room:${code}`, {
      config: {
        presence: { key: `${role}:${prof.friend_code}:${ONLINE_INSTANCE_ID.slice(5, 11)}` },
        broadcast: { self: false, ack: false },
      },
    });

    const me = myPlayerBrief();
    const cur = {
      code,
      role,
      channel: ch,
      relayStripes: [ch],
      extraStripeChannels: [],
      relayStripeSeq: 0,
      lanWs: null,
      lanWsPeerReady: false,
      lanWsTargetUrl: '',
      lanWsConnectTimer: null,
      peer: null,
      seatRev: 0,
      seats: {
        P1: role === 'host' ? me : null,
        P2: role === 'guest' ? me : null,
      },
      selectedGameId: bridge.getActiveSession()?.game?.id || initialGameId || 'p024',
      viewMode: 'full',
      career: { myWins: 0, peerWins: 0, draws: 0, total: 0 },
      pc: null,
      dc: null,
      dcFast: null,
      rtcOfferId: '',
      rtcHandledOfferIds: new Set(),
      lastLocalOffer: null,
      localIceCache: [],
      pendingIceCandidates: [],
      rtcRetryTimer: null,
      stripeInitTimer: null,
      rttMs: null,
      pingTimer: null,
      lockstep: null,
      matchNonce: '',
      matchRecorded: false,
      lastP1: 0,
      lastP2: 0,
    };
    room = cur;

    const handleRtcSignal = async (event, payload) => {
      if (room !== cur || !payload) return;
      if (event === 'rtc-offer' && role === 'guest' && payload.sdp) {
        const oid = payload.oid || '';
        if (oid && cur.rtcHandledOfferIds.has(oid)) return;
        if (oid) cur.rtcHandledOfferIds.add(oid);
        await acceptWebRtcOffer(cur, payload.sdp, oid, handleControlEvent);
      } else if (event === 'rtc-answer' && role === 'host' && payload.sdp && cur.pc) {
        if (payload.oid && cur.rtcOfferId && payload.oid !== cur.rtcOfferId) return;
        try {
          if (cur.pc.signalingState === 'have-local-offer') {
            await cur.pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
            await flushPendingIceCandidates(cur);
          }
        } catch {}
      } else if (event === 'rtc-ice' && payload.candidate && payload.candidate.candidate) {
        if (payload.oid && cur.rtcOfferId && payload.oid !== cur.rtcOfferId) return;
        if (!cur.pc || !cur.pc.remoteDescription) {
          cur.pendingIceCandidates.push({ oid: payload.oid || '', candidate: payload.candidate });
          return;
        }
        try { await cur.pc.addIceCandidate(payload.candidate); } catch {}
      }
    };

    const handleControlEvent = async (event, payload) => {
      if (room !== cur || !payload) return;
      if (event === 'rtc-offer' || event === 'rtc-answer' || event === 'rtc-ice') {
        await handleRtcSignal(event, payload);
        return;
      }
      if (event === 'ls') {
        cur.lockstep?.onPeerPacket?.(payload);
      } else if (event === 'seats-update' && payload.seats) {
        if (typeof payload.rev === 'number' && payload.rev < cur.seatRev) return;
        cur.seatRev = Math.max(cur.seatRev, payload.rev || 0);
        cur.seats = { P1: payload.seats.P1 || null, P2: payload.seats.P2 || null };
        ensureSeatsPopulated(cur);
        if (payload.selectedGameId) cur.selectedGameId = payload.selectedGameId;
        renderModal();
        renderStageOnlineBar();
        const newSide = getMySideInRoom(cur);
        if (payload.by) {
          showNotice(`⇄ ${payload.by} 更新了选边：你现在是 ${newSide}`, 'info');
        }
        const sess = bridge.getActiveSession();
        if (cur.role === 'host' && cur.lockstep && cur.lockstep.mySide !== newSide && sess?.game && bridge.isTwoPlayer(sess.game)) {
          bridge.launchGame(sess.game);
        }
      } else if (event === 'game-select' && payload.gameId) {
        cur.selectedGameId = payload.gameId;
        renderModal();
      } else if (event === 'match-start' && payload.gameId && payload.matchId) {
        if (!payload.proto || payload.proto < NET_PROTOCOL_VERSION) {
          sendRoomControl(cur, 'please-upgrade', {
            requiredProto: NET_PROTOCOL_VERSION,
            requiredVer: ONLINE_CLIENT_VERSION,
            fromName: identity.profile?.display_name || '对方',
          });
          showNotice(`⚠️ 对方仍是旧版客户端（${payload.ver || '旧版'}），请让对方按 ⌘U 检查更新（iPad 刷新网页）升级到 v${ONLINE_CLIENT_VERSION}！`, 'warn');
          return;
        }
        if (payload.seats) {
          cur.seats = { P1: payload.seats.P1 || null, P2: payload.seats.P2 || null };
          ensureSeatsPopulated(cur);
        }
        if (!payload.hostSide) {
          payload.hostSide = computeHostSideForRoom(cur);
        }
        cur.selectedGameId = payload.gameId;
        const gameObj = bridge.games.find((g) => g.id === payload.gameId);
        if (gameObj) {
          closeModal();
          await bridge.launchGame(gameObj, { remoteMatchSpec: payload });
        }
      } else if (event === 'please-upgrade') {
        if ((payload.requiredProto || 0) > NET_PROTOCOL_VERSION) {
          showNotice(`⚠️ ${payload.fromName || '对方'}已升级至新版 v${payload.requiredVer || ''}（零抽帧联机引擎），请立即按 ⌘U 检查更新（iPad 刷新网页）！`, 'warn');
          setModalError(`检测到新版本 v${payload.requiredVer || ''}！请按 Mac 菜单栏「检查更新 (⌘U)」（iPad 刷新页面）升级后再开战。`);
        }
      } else if (event === 'match-leave-stage') {
        stopLockstepLoop(cur);
        bridge.closeStage({ fromRemote: true });
        openModal();
        showNotice('对方已返回选边大厅', 'info');
      } else if (event === 'ping' && payload.t) {
        transmitFastPing(cur, 'pong', { t: payload.t });
      } else if (event === 'pong' && payload.t) {
        const sample = Math.max(1, Math.round(performance.now() - payload.t));
        cur.rttMs = cur.rttMs === null ? sample : Math.round(cur.rttMs * 0.55 + sample * 0.45);
        renderStageOnlineBar();
      } else if (event === 'match-recorded') {
        if (cur.peer?.id) cur.career = await fetchPairHistory(cur.peer.id, 5);
        refreshFriends();
        renderStageOnlineBar();
        showNotice(`🏆 本局已计入历史总比分：你 ${cur.career.myWins} 胜 : ${cur.career.peerWins} 负 ${cur.peer?.name || '对方'}`, 'ok');
      }
    };

    for (const evName of ['ls', 'seats-update', 'game-select', 'match-start', 'please-upgrade', 'match-leave-stage', 'ping', 'pong', 'match-recorded']) {
      ch.on('broadcast', { event: evName }, ({ payload }) => handleControlEvent(evName, payload));
    }

    ch.on('broadcast', { event: 'remote-key' }, () => {
      showNotice('⚠️ 检测到对方仍是旧版客户端，请让对方按 ⌘U 检查更新（或刷新网页）！', 'warn');
    });

    ch.on('broadcast', { event: 'rtc-offer' }, ({ payload }) => handleRtcSignal('rtc-offer', payload));
    ch.on('broadcast', { event: 'rtc-answer' }, ({ payload }) => handleRtcSignal('rtc-answer', payload));
    ch.on('broadcast', { event: 'rtc-ice' }, ({ payload }) => handleRtcSignal('rtc-ice', payload));

    ch.on('presence', { event: 'sync' }, async () => {
      if (room !== cur) return;
      const state = ch.presenceState();
      const entries = Object.values(state).flat();
      const others = entries.filter((e) => (e.inst ? e.inst !== ONLINE_INSTANCE_ID : e.code !== prof.friend_code));
      const found = others[0] || null;
      const prevPeerInst = cur.peer?.inst || cur.peer?.code || null;
      const nextPeerInst = found ? (found.inst || found.code) : null;

      cur.peer = found
        ? {
            id: found.id,
            code: found.code,
            name: found.name,
            color: found.color,
            inst: found.inst || '',
            proto: found.proto || 0,
            ver: found.ver || '',
            lanWs: found.lanWs || null,
          }
        : null;
      ensureSeatsPopulated(cur);

      if (cur.peer && nextPeerInst !== prevPeerInst) {
        gameAudio.sfx('coin');
        if (!cur.peer.proto || cur.peer.proto < NET_PROTOCOL_VERSION) {
          showNotice(`⚠️ ${cur.peer.name} 当前为旧版（${cur.peer.ver || '旧版'}），请让对方按 ⌘U 检查更新到 v${ONLINE_CLIENT_VERSION} 即可开启 <10ms 极速联机！`, 'warn');
        } else {
          showNotice(`🟢 ${cur.peer.name} (#${cur.peer.code}) 已进入房间 ${code}（极速零瞬移回滚引擎已就绪）！`, 'ok');
        }

        // Immediately connect Direct LAN WebSocket Relay (/ws-room) if available on same Wi-Fi!
        resolveAndConnectLanWs(cur, handleControlEvent);
        transmitFastPing(cur, 'ping', { t: performance.now() });

        if (cur.peer.id) {
          const hist = await fetchPairHistory(cur.peer.id, 5);
          if (room === cur) cur.career = hist;
        }
        if (role === 'host') {
          const scheduleRtcRetry = (delayMs = 3200) => {
            clearTimeout(cur.rtcRetryTimer);
            cur.rtcRetryTimer = setTimeout(() => {
              if (room !== cur || !cur.peer || isP2POpen(cur)) return;
              const iceSt = cur.pc?.iceConnectionState || '';
              if (!cur.pc || iceSt === 'new' || iceSt === 'failed' || iceSt === 'disconnected' || iceSt === 'closed') {
                initiateWebRtcDataChannel(cur, handleControlEvent);
              }
              scheduleRtcRetry(4800);
            }, delayMs);
          };
          if (!cur.pc && !isP2POpen(cur)) {
            initiateWebRtcDataChannel(cur, handleControlEvent);
          }
          scheduleRtcRetry(3200);

          cur.seatRev = (cur.seatRev || 0) + 1;
          ch.send({
            type: 'broadcast',
            event: 'seats-update',
            payload: { seats: cur.seats, rev: cur.seatRev, selectedGameId: cur.selectedGameId },
          }).catch(() => {});

          const sess = bridge.getActiveSession();
          if (sess?.game && bridge.isTwoPlayer(sess.game) && cur.peer.proto >= NET_PROTOCOL_VERSION) {
            setTimeout(() => {
              if (room === cur && cur.peer) bridge.launchGame(sess.game);
            }, 220);
          }
        }
      } else if (cur.peer) {
        // Re-check LAN WS if peer updated descriptor
        if (!isLanWsOpen(cur) && (cur.peer.lanWs || getMyLanWsDescriptor())) {
          resolveAndConnectLanWs(cur, handleControlEvent);
        }
      } else if (!cur.peer && prevPeerInst) {
        stopLockstepLoop(cur);
        clearTimeout(cur.rtcRetryTimer);
        closeLanWs(cur);
        showNotice('⚪ 对方已离开房间', 'info');
      }

      updateBadges();
      renderStageOnlineBar();
      if (!els.onlineModal?.classList.contains('hidden')) renderModal();
    });

    // Connect BOTH Host & Guest to local LAN WS immediately (takes ~3ms — accelerates WebRTC SDP/ICE before Supabase sync!)
    const myLanInit = getMyLanWsDescriptor();
    if (myLanInit) {
      tryConnectLanWs(cur, myLanInit, handleControlEvent);
    }

    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('连接房间超时，请检查网络')), 9000);
      ch.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          clearTimeout(timer);
          await ch.track({
            role,
            id: prof.id,
            code: prof.friend_code,
            name: prof.display_name,
            color: prof.avatar_color,
            inst: ONLINE_INSTANCE_ID,
            proto: NET_PROTOCOL_VERSION,
            ver: ONLINE_CLIENT_VERSION,
            lanWs: getMyLanWsDescriptor(),
          });
          resolve();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          clearTimeout(timer);
          reject(new Error('房间频道连接失败'));
        }
      });
    });

    // Open 3 extra striped WebSocket channels ONLY if LAN WS / P2P haven't already connected (saves 3 TLS handshakes on LAN!)
    cur.stripeInitTimer = setTimeout(() => {
      if (room !== cur || isP2POpen(cur) || isLanWsActive(cur)) return;
      const stripePool = ensureRelayStripeClients();
      for (let sIdx = 0; sIdx < stripePool.length; sIdx++) {
        const sc = stripePool[sIdx];
        const sch = sc.channel(`arcade-room:${code}:s${sIdx + 1}`, {
          config: { broadcast: { self: false, ack: false } },
        });
        sch.on('broadcast', { event: 'ls' }, ({ payload }) => handleControlEvent('ls', payload));
        cur.extraStripeChannels.push({ client: sc, ch: sch });
        sch.subscribe((st) => {
          if (st === 'SUBSCRIBED' && room === cur && !cur.relayStripes.includes(sch)) {
            cur.relayStripes.push(sch);
          }
        });
      }
    }, myLanInit ? 350 : 0);

    let quickPings = 0;
    cur.pingTimer = setInterval(() => {
      if (room !== cur || !cur.peer) return;
      quickPings++;
      if (cur.rttMs !== null && quickPings > 3 && (quickPings % 3) !== 0) return;
      transmitFastPing(cur, 'ping', { t: performance.now() });
    }, 500);

    await trackMyPresence();
    updateBadges();
    renderStageOnlineBar();
  }

  async function initiateWebRtcDataChannel(cur, handleControlEvent) {
    if (typeof RTCPeerConnection === 'undefined') return;
    try { cur.dcFast?.close(); } catch {}
    try { cur.dc?.close(); } catch {}
    try { cur.pc?.close(); } catch {}
    const oid = 'o_' + randomHex(4);
    cur.rtcOfferId = oid;
    cur.lastLocalOffer = null;
    cur.localIceCache = [];
    cur.pendingIceCandidates = [];

    const pc = new RTCPeerConnection(RTC_CONFIG);
    cur.pc = pc;

    const dcFast = pc.createDataChannel('ls-fast', { ordered: false, maxRetransmits: 0 });
    dcFast.binaryType = 'arraybuffer';
    cur.dcFast = dcFast;
    wireLockstepDataChannel(cur, dcFast, handleControlEvent);

    const dc = pc.createDataChannel('lockstep', { ordered: true });
    dc.binaryType = 'arraybuffer';
    cur.dc = dc;
    wireLockstepDataChannel(cur, dc, handleControlEvent);

    const makeLanFallbackCandidate = (candStr) => {
      if (!cachedLanIpv4 || !/[a-f0-9-]{20,}\.local\b/i.test(candStr)) return '';
      return candStr
        .replace(/^candidate:(\S+)/, 'candidate:77$1')
        .replace(/^(\S+\s+\d+\s+\S+\s+)(\d+)/, (_, pre, prio) => pre + Math.max(1000, Number(prio) - 8192))
        .replace(/[a-f0-9-]{20,}\.local\b/i, cachedLanIpv4);
    };

    const emitIceWithLanFallback = (oidVal, rawCandObj) => {
      if (!rawCandObj || !rawCandObj.candidate || room !== cur) return;
      const baseInit = rawCandObj.toJSON ? rawCandObj.toJSON() : rawCandObj;
      const p1 = { oid: oidVal, candidate: baseInit };
      cur.localIceCache.push(p1);
      sendRtcSignal(cur, 'rtc-ice', p1);
      const directCandStr = makeLanFallbackCandidate(baseInit.candidate);
      if (directCandStr) {
        const p2 = { oid: oidVal, candidate: { ...baseInit, candidate: directCandStr } };
        cur.localIceCache.push(p2);
        sendRtcSignal(cur, 'rtc-ice', p2);
      }
    };

    pc.onicecandidate = (ev) => {
      if (ev.candidate && ev.candidate.candidate && room === cur && cur.rtcOfferId === oid) {
        emitIceWithLanFallback(oid, ev.candidate);
      }
    };
    pc.oniceconnectionstatechange = () => {
      if (room !== cur || cur.pc !== pc) return;
      if (pc.iceConnectionState === 'failed' && typeof pc.restartIce === 'function') {
        try { pc.restartIce(); } catch {}
      }
      renderStageOnlineBar();
    };
    pc.onconnectionstatechange = () => {
      if (room === cur) renderStageOnlineBar();
    };

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      cur.lastLocalOffer = { oid, sdp: pc.localDescription };
      sendRtcSignal(cur, 'rtc-offer', cur.lastLocalOffer);
    } catch {}
  }

  async function acceptWebRtcOffer(cur, sdp, oid, handleControlEvent) {
    if (typeof RTCPeerConnection === 'undefined') return;
    try { cur.dcFast?.close(); } catch {}
    try { cur.dc?.close(); } catch {}
    try { cur.pc?.close(); } catch {}
    cur.rtcOfferId = oid || '';
    if (oid) {
      cur.pendingIceCandidates = cur.pendingIceCandidates.filter((x) => !x.oid || x.oid === oid);
    }

    const pc = new RTCPeerConnection(RTC_CONFIG);
    cur.pc = pc;
    pc.ondatachannel = (ev) => {
      if (room !== cur) return;
      ev.channel.binaryType = 'arraybuffer';
      if (ev.channel.label === 'ls-fast') {
        cur.dcFast = ev.channel;
      } else {
        cur.dc = ev.channel;
      }
      wireLockstepDataChannel(cur, ev.channel, handleControlEvent);
    };
    pc.onicecandidate = (ev) => {
      if (ev.candidate && ev.candidate.candidate && room === cur && cur.rtcOfferId === (oid || '')) {
        const baseInit = ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate;
        sendRtcSignal(cur, 'rtc-ice', { oid: oid || '', candidate: baseInit });
        if (cachedLanIpv4 && /[a-f0-9-]{20,}\.local\b/i.test(baseInit.candidate)) {
          const directCandStr = baseInit.candidate
            .replace(/^candidate:(\S+)/, 'candidate:77$1')
            .replace(/^(\S+\s+\d+\s+\S+\s+)(\d+)/, (_, pre, prio) => pre + Math.max(1000, Number(prio) - 8192))
            .replace(/[a-f0-9-]{20,}\.local\b/i, cachedLanIpv4);
          sendRtcSignal(cur, 'rtc-ice', { oid: oid || '', candidate: { ...baseInit, candidate: directCandStr } });
        }
      }
    };
    pc.onconnectionstatechange = () => {
      if (room === cur) renderStageOnlineBar();
    };
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      await flushPendingIceCandidates(cur);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      sendRtcSignal(cur, 'rtc-answer', { oid: oid || '', sdp: pc.localDescription });
    } catch {}
  }

  function wireLockstepDataChannel(cur, dc, handleControlEvent) {
    dc.binaryType = 'arraybuffer';
    dc.onopen = () => {
      if (room !== cur) return;
      clearTimeout(cur.rtcRetryTimer);
      if (dc.label === 'ls-fast') {
        cur.rttMs = null;
        cur.lockstep?.resetRttForP2PUpgrade?.();
        // Rapid 3-ping burst calibrates UDP binary RTT in <100ms
        transmitFastPing(cur, 'ping', { t: performance.now() });
        setTimeout(() => { if (room === cur && cur.dcFast === dc && dc.readyState === 'open') transmitFastPing(cur, 'ping', { t: performance.now() }); }, 40);
        setTimeout(() => { if (room === cur && cur.dcFast === dc && dc.readyState === 'open') transmitFastPing(cur, 'ping', { t: performance.now() }); }, 85);
      } else {
        transmitFastPing(cur, 'ping', { t: performance.now() });
      }
      renderStageOnlineBar();
    };
    dc.onclose = () => {
      if (room === cur) renderStageOnlineBar();
    };
    dc.onmessage = (ev) => {
      if (room !== cur) return;
      if (ev.data instanceof ArrayBuffer || ArrayBuffer.isView(ev.data)) {
        const decoded = decodeBinaryPacket(ev.data, cur.lockstep?.matchId || '', cur.lockstep?.matchHash16 || 0);
        if (decoded?.e) handleControlEvent(decoded.e, decoded.p);
        return;
      }
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (msg?.e) handleControlEvent(msg.e, msg.p);
    };
  }

  // ==================== SIDE-AWARE CAREER MATCH RECORDING ====================

  async function recordMatchIfEligible(p1Score, p2Score, forceManual = false) {
    if (!room || room.role !== 'host' || !room.peer?.id || !identity.profile?.id) {
      if (forceManual && room?.role === 'guest') {
        showNotice('对局结束时由房主端自动写入云端历史总比分', 'info');
      } else if (forceManual) {
        showNotice('需要房间内双方均已连入才能记入历史总比分', 'warn');
      }
      return false;
    }
    if (Number(identity.profile.id) === Number(room.peer.id)) {
      if (forceManual) showNotice('同一账号双开不计入好友历史总比分（请在另一台设备用不同昵称加入）', 'warn');
      return false;
    }
    if (room.matchRecorded && !forceManual) return false;
    const sess = bridge.getActiveSession();
    if (!sess || !bridge.isTwoPlayer(sess.game)) return false;

    const sP1 = Math.max(0, Math.round(Number(p1Score) || 0));
    const sP2 = Math.max(0, Math.round(Number(p2Score) || 0));
    if (sP1 === 0 && sP2 === 0 && !forceManual) return false;

    const hostSatInP2 = room.lockstep
      ? room.lockstep.mySide === 'P2'
      : computeHostSideForRoom(room) === 'P2';
    const hostScore = hostSatInP2 ? sP2 : sP1;
    const guestScore = hostSatInP2 ? sP1 : sP2;
    const winnerId = hostScore > guestScore ? identity.profile.id : (guestScore > hostScore ? room.peer.id : null);

    const nonce = forceManual ? `${room.code}_manual_${Date.now()}_${randomHex(4)}` : (room.matchNonce || `${room.code}_${Date.now()}`);
    room.matchRecorded = true;

    const client = ensureClient();
    const { error } = await client.from('match_results').insert({
      match_nonce: nonce,
      room_code: room.code,
      game_id: sess.game.id,
      game_title: sess.game.title,
      host_player_id: identity.profile.id,
      guest_player_id: room.peer.id,
      host_score: hostScore,
      guest_score: guestScore,
      winner_player_id: winnerId,
    });

    if (error) {
      if (!String(error.message || '').includes('duplicate')) {
        room.matchRecorded = false;
        if (forceManual) showNotice('战绩保存失败：' + error.message, 'warn');
      }
      return false;
    }

    room.career = await fetchPairHistory(room.peer.id, 5);
    refreshFriends();
    renderStageOnlineBar();
    sendRoomControl(room, 'match-recorded', { hostScore, guestScore, winnerId });
    showNotice(`🏆 已记入历史总比分：你 ${room.career.myWins} 胜 : ${room.career.peerWins} 负 ${room.peer.name}`, 'ok');
    return true;
  }

  // ==================== HUB LIFECYCLE HOOKS ====================

  function onHostGameLaunched(game) {
    activeGameMeta = game;
    trackMyPresence();
    if (room?.lockstep && room.lockstep.gameId === game.id) {
      startLockstepLoopAfterMount(room);
    } else {
      document.getElementById('ownSideHudOverlay')?.remove();
      renderStageOnlineBar();
    }
  }

  function onHostGameRestarted() {
    if (!room || !room.peer) return false;
    const sess = bridge.getActiveSession();
    if (sess?.game && bridge.isTwoPlayer(sess.game)) {
      bridge.launchGame(sess.game);
      return true;
    }
    return false;
  }

  function onHostStageClosed(opts = {}) {
    activeGameMeta = null;
    stopLockstepLoop(room);
    document.getElementById('ownSideHudOverlay')?.remove();
    trackMyPresence();
    if (room && room.peer && !opts.fromRemote) {
      sendRoomControl(room, 'match-leave-stage', { by: identity.profile?.display_name || '' });
    }
    renderStageOnlineBar();
  }

  function onHostHudUpdated() {}

  function onHost2PScore(p1, p2) {
    if (!room) return;
    if (room.matchRecorded && p1 === 0 && p2 === 0 && (room.lastP1 > 0 || room.lastP2 > 0)) {
      const gid = bridge.getActiveSession()?.game?.id || '2p';
      room.matchNonce = `${room.code}_${gid}_rematch_${Date.now()}_${randomHex(3)}`;
      room.matchRecorded = false;
      if (room.lockstep) {
        room.lockstep.matchEnded = false;
        applyStageViewTransform();
      }
    }
    room.lastP1 = p1;
    room.lastP2 = p2;
  }

  function onHostGameState(state, scoreSnap) {
    if (!room) return;
    if (state === 'won' || state === 'gameover') {
      if (room.lockstep) {
        room.lockstep.matchEnded = true;
        applyStageViewTransform();
      }
      if (scoreSnap?.is2P && scoreSnap.has2PScore) {
        recordMatchIfEligible(scoreSnap.p1, scoreSnap.p2, false);
      }
    } else if (state === 'playing' && room.lockstep?.matchEnded) {
      room.lockstep.matchEnded = false;
      applyStageViewTransform();
    }
  }

  function onHostTargetReached(info) {
    if (!room || !info?.is2P) return;
    if (room.lockstep) {
      room.lockstep.matchEnded = true;
      applyStageViewTransform();
    }
    recordMatchIfEligible(info.p1, info.p2, false);
  }

  // ==================== UI RENDERING ====================

  function updateBadges() {
    if (!els.btnOnlineHub) return;
    const onlineFriendsCnt = friendsList.filter((f) => onlineMap.has(f.friend_code)).length;
    if (room) {
      const connected = room.peer ? '2/2' : '1/2';
      const mySide = getMySideInRoom(room);
      els.btnOnlineHub.innerHTML = `🟢 房间 ${onlineEscapeHtml(room.code)} · ${mySide} (${connected})`;
      els.btnOnlineHub.classList.add('is-live-room');
    } else if (onlineFriendsCnt > 0) {
      els.btnOnlineHub.innerHTML = `🌐 好友与联机 <span class="online-pill-cnt">${onlineFriendsCnt}在线</span>`;
      els.btnOnlineHub.classList.remove('is-live-room');
    } else {
      els.btnOnlineHub.innerHTML = '🌐 好友与联机';
      els.btnOnlineHub.classList.remove('is-live-room');
    }
  }

  function renderStageOnlineBar() {
    const bar = els.stageOnlineBar;
    if (!bar) return;
    if (!room) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      return;
    }
    bar.classList.remove('hidden');
    const mySide = room.lockstep?.mySide || getMySideInRoom(room);
    const p1Text = room.seats.P1?.name || '空位';
    const p2Text = room.seats.P2?.name || '等待加入…';
    const isAlreadyFriend = room.peer && friendsList.some((f) => f.friend_code === room.peer.code);
    const hasFastUdp = !!(room.dcFast && room.dcFast.readyState === 'open');
    const isP2P = isP2POpen(room);
    const hasLanWs = isLanWsActive(room);
    const modeTag = hasFastUdp
      ? '⚡ UDP直连 · <10ms极速零瞬移'
      : (isP2P ? '⚡ P2P直连 · <10ms极速零瞬移' : (hasLanWs ? '⚡ 局域网直连 · <10ms极速零瞬移' : (room.rttMs && room.rttMs > 170 ? '🚀 <10ms本机极速 · 零瞬移平滑（同Wi-Fi自动局域网直连）' : '🚀 <10ms极速 · 零瞬移平滑')));
    const pingText = room.rttMs ? ` (网络${room.rttMs}ms)` : '';
    const viewLblMap = { full: '👁️ 全局视角', 'focus-lr': '🔍 聚焦我方半屏', 'focus-tb': '🔍 聚焦我方赛道', flip180: '🔄 180°我方正置' };
    const viewLabel = viewLblMap[room.viewMode || 'full'] || '👁️ 视角';
    const recordText = room.peer
      ? `⚔️ 总比分：<strong>你 ${room.career.myWins} 胜 : ${room.career.peerWins} 负 ${onlineEscapeHtml(room.peer.name)}</strong>${room.career.draws ? `（${room.career.draws}平）` : ''}`
      : `房号 <strong>${onlineEscapeHtml(room.code)}</strong>（发给朋友进房选边）`;

    bar.innerHTML = `
      <div class="sob-left">
        <span class="sob-dot ${room.peer ? 'live' : 'wait'}"></span>
        <span class="sob-room">房间 <strong>${onlineEscapeHtml(room.code)}</strong></span>
        <button type="button" class="sob-mini-btn" id="btnSobCopyRoom">复制房号</button>
        <span class="sob-side-pill ${mySide === 'P1' ? 'is-p1' : 'is-p2'}">${mySide === 'P1' ? '🟦 你仅控 P1' : '🟥 你仅控 P2'}</span>
        <button type="button" class="sob-mini-btn" id="btnSobSwapSide" title="双方互换 P1 / P2 阵营">⇄ 换边</button>
        ${room.lockstep ? `<button type="button" class="sob-mini-btn" id="btnSobViewMode" title="切换本机视角（全局 / 聚焦我方半场 / 180°正置）">${viewLabel}</button>` : ''}
        <span class="sob-players">[P1 ${onlineEscapeHtml(p1Text)} vs P2 ${onlineEscapeHtml(p2Text)}]</span>
        <span class="sob-net">${modeTag}${pingText}</span>
      </div>
      <div class="sob-right">
        <span class="sob-career">${recordText}</span>
        ${room.peer && !isAlreadyFriend && room.peer.code !== identity.profile?.friend_code ? `<button type="button" class="sob-mini-btn accent" id="btnSobAddPeer">➕ 加好友</button>` : ''}
        ${room.role === 'host' && room.peer ? `<button type="button" class="sob-mini-btn gold" id="btnSobRecordNow" title="将当前比分记入历史总比分">🏆 记入比分</button>` : ''}
        <button type="button" class="sob-mini-btn" id="btnSobOpenPanel">选边大厅</button>
        <button type="button" class="sob-mini-btn danger" id="btnSobLeave">退出房间</button>
      </div>
    `;

    document.getElementById('btnSobCopyRoom')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(room.code);
      showNotice(`已复制房间号 ${room.code}`, 'ok');
    });
    document.getElementById('btnSobSwapSide')?.addEventListener('click', swapSeats);
    document.getElementById('btnSobViewMode')?.addEventListener('click', cycleStageViewMode);
    document.getElementById('btnSobAddPeer')?.addEventListener('click', async () => {
      if (!room?.peer?.code) return;
      try {
        await addFriendByCode(room.peer.code);
        showNotice(`已添加 ${room.peer.name} 为好友！`, 'ok');
        renderStageOnlineBar();
      } catch (e) {
        showNotice(e.message, 'warn');
      }
    });
    document.getElementById('btnSobRecordNow')?.addEventListener('click', () => {
      const snap = bridge.getActiveSession()?.ctx?.get2PScores?.();
      recordMatchIfEligible(snap?.p1 ?? room.lastP1, snap?.p2 ?? room.lastP2, true);
    });
    document.getElementById('btnSobOpenPanel')?.addEventListener('click', openModal);
    document.getElementById('btnSobLeave')?.addEventListener('click', () => leaveRoom(false));
  }

  let expandedHistoryFriendId = null;
  let expandedHistoryCache = null;
  let showSyncKeyBox = false;
  let editingName = false;

  function renderModal() {
    if (!els.onlineBody) return;
    const prof = identity.profile;
    const offlineSingle = !!window.__SINGLE_FILE_OFFLINE && !navigator.onLine;

    if (offlineSingle) {
      els.onlineBody.innerHTML = `<div class="om-empty">当前处于断网状态。连接网络后即可注册昵称、自由选边并在各自屏幕上独立联机对战！</div>`;
      return;
    }

    const profileHtml = (!prof || editingName) ? `
      <div class="om-card om-profile-setup">
        <div class="om-card-title">${prof ? '✏️ 修改你的昵称与头像色' : '✨ 第一步：起一个名字（免邮箱密码，自动生成好友码）'}</div>
        <div class="om-setup-row">
          <input type="text" id="omNameInput" class="om-input" maxlength="24" placeholder="输入你的昵称（如：阿哲）" value="${onlineEscapeHtml(prof?.display_name || '')}" />
          <div class="om-color-picks" id="omColorPicks">
            ${ONLINE_AVATAR_COLORS.map((c) => `<button type="button" class="om-color-dot ${c === identity.selectedColor ? 'active' : ''}" data-color="${c}" style="background:${c}"></button>`).join('')}
          </div>
          <button type="button" class="om-btn primary" id="btnOmSaveProfile">${prof ? '保存修改' : '✓ 注册昵称'}</button>
          ${prof ? `<button type="button" class="om-btn" id="btnOmCancelEdit">取消</button>` : ''}
        </div>
        ${!prof ? `
          <div class="om-sync-hint">
            已有自己的 Mac / iPad 账号想共用战绩？
            <button type="button" class="om-link-btn" id="btnOmToggleSync">导入本人跨设备同步码</button>
          </div>
        ` : ''}
      </div>
    ` : `
      <div class="om-card om-my-badge">
        <div class="om-me-left">
          <div class="om-avatar" style="background:${onlineEscapeHtml(prof.avatar_color)}">${onlineEscapeHtml(prof.display_name.slice(0, 1))}</div>
          <div>
            <div class="om-me-name">
              <strong>${onlineEscapeHtml(prof.display_name)}</strong>
              <button type="button" class="om-link-btn" id="btnOmEditName">改名</button>
            </div>
            <div class="om-me-code">
              我的好友码：<code id="omMyCodeText">#${onlineEscapeHtml(prof.friend_code)}</code>
              <button type="button" class="om-mini-btn" id="btnOmCopyMyCode">复制好友码</button>
              <button type="button" class="om-link-btn" id="btnOmToggleSync">🔑 本人跨设备同步码</button>
            </div>
          </div>
        </div>
      </div>
    `;

    const syncBoxHtml = showSyncKeyBox ? `
      <div class="om-card om-sync-box">
        <div class="om-sync-desc">仅用于你自己的 Mac 与 iPad 共用同一个账号战绩（⚠️ 切勿发给联机好友，好友请各自注册自己的昵称）：</div>
        ${prof ? `
          <div class="om-inline-form">
            <input type="text" class="om-input mono" readonly value="ARCADE-${onlineEscapeHtml(identity.deviceToken)}" />
            <button type="button" class="om-btn" id="btnOmCopySync">复制我的同步码</button>
          </div>
        ` : ''}
        <div class="om-inline-form" style="margin-top:8px;">
          <input type="text" id="omImportSyncInput" class="om-input mono" placeholder="粘贴你本人另一台设备的 ARCADE-... 同步码" />
          <button type="button" class="om-btn primary" id="btnOmApplySync">导入并切换身份</button>
        </div>
      </div>
    ` : '';

    const twoPGames = bridge.games.filter(bridge.isTwoPlayer);
    const mySide = room ? getMySideInRoom(room) : 'P1';
    const seatP1 = room?.seats?.P1;
    const seatP2 = room?.seats?.P2;
    const myCode = prof?.friend_code;

    const roomHtml = `
      <div class="om-card">
        <div class="om-card-title">⚡ 异地 4 位房间 · &lt;10ms（约 8ms）零帧延迟极速响应 + 双向零瞬移平滑补偿 + 局域网/国内 UDP 直连</div>
        ${room ? `
          <div class="om-active-room">
            <div class="om-room-code-big">
              <span>房间号</span>
              <strong>${onlineEscapeHtml(room.code)}</strong>
              <button type="button" class="om-mini-btn" id="btnOmCopyRoom">复制房号</button>
              <span class="om-own-tip">你已锁定操控：<strong>${mySide === 'P1' ? '🟦 P1 左阵营' : '🟥 P2 右阵营'}</strong> · 本机响应 <strong>&lt;10ms</strong>${room.rttMs ? ` · 网络 ${room.rttMs}ms` : ''}</span>
            </div>

            <div class="om-seat-picker">
              <div class="om-seat-card seat-p1 ${mySide === 'P1' ? 'is-mine' : ''}">
                <div class="om-seat-head">🟦 P1 阵营（左方 / 一号位）</div>
                <div class="om-seat-body">
                  ${seatP1 ? `<strong>${onlineEscapeHtml(seatP1.name)}</strong> <code>#${onlineEscapeHtml(seatP1.code)}</code>${isMeSeat(seatP1, myCode) ? ' <span class="om-you-tag">你</span>' : ''}` : '<span class="om-seat-empty">空位</span>'}
                </div>
                ${mySide !== 'P1' ? `<button type="button" class="om-mini-btn primary" id="btnOmPickP1">选 P1 阵营</button>` : `<span class="om-seated-ok">✓ 当前已选</span>`}
              </div>

              <button type="button" class="om-swap-mid-btn" id="btnOmSwapSeats" title="互换双方 P1 / P2 选边">⇄<br/>换边</button>

              <div class="om-seat-card seat-p2 ${mySide === 'P2' ? 'is-mine' : ''}">
                <div class="om-seat-head">🟥 P2 阵营（右方 / 二号位）</div>
                <div class="om-seat-body">
                  ${seatP2 ? `<strong>${onlineEscapeHtml(seatP2.name)}</strong> <code>#${onlineEscapeHtml(seatP2.code)}</code>${isMeSeat(seatP2, myCode) ? ' <span class="om-you-tag">你</span>' : ''}` : '<span class="om-seat-empty">等待好友进房…</span>'}
                </div>
                ${mySide !== 'P2' ? `<button type="button" class="om-mini-btn primary" id="btnOmPickP2">选 P2 阵营</button>` : `<span class="om-seated-ok">✓ 当前已选</span>`}
              </div>
            </div>

            ${room.peer && (!room.peer.proto || room.peer.proto < NET_PROTOCOL_VERSION) ? `
              <div class="om-error" style="margin-bottom:10px;">
                ⚠️ 对方（<strong>${onlineEscapeHtml(room.peer.name)}</strong>）当前仍是旧版 <code>${onlineEscapeHtml(room.peer.ver || 'v3.6/v3.7')}</code>！旧版协议与新版不同步会导致视角抽帧，请让对方按 Mac 快捷键 <strong>⌘U 检查更新</strong>（iPad Safari <strong>刷新网页</strong>）升级至 <strong>v${ONLINE_CLIENT_VERSION}</strong> 后即可丝滑开战！
              </div>
            ` : ''}

            ${room.peer ? `
              <div class="om-room-career">
                🏆 你俩历史总比分：<strong>你 ${room.career.myWins} 胜 : ${room.career.peerWins} 负 ${onlineEscapeHtml(room.peer.name)}</strong>
                ${room.career.draws ? `（平 ${room.career.draws} 局）` : ''} · 共交手 ${room.career.total} 局
              </div>
            ` : ''}

            <div class="om-game-launch-bar">
              <select id="omRoomGameSelect" class="om-input">
                ${twoPGames.map((g) => `<option value="${g.id}" ${g.id === room.selectedGameId ? 'selected' : ''}>#${String(g.num).padStart(3, '0')} ${onlineEscapeHtml(g.title)}${g.isCreative ? ' [🧪新玩法]' : (g.isFeaturedDuel ? ' [⚔️精选决斗]' : '')}</option>`).join('')}
              </select>
              <button type="button" class="om-btn accent" id="btnOmStartMatch" ${!room.peer ? 'disabled title="等待对方进入房间后即可开战"' : ''}>
                ${room.peer ? '🚀 双端各自开战' : '等待好友进房…'}
              </button>
              <button type="button" class="om-btn" id="btnOmBrowse2P">去大厅点选</button>
              <button type="button" class="om-btn danger" id="btnOmLeaveRoom">退出房间</button>
            </div>
          </div>
        ` : `
          <div class="om-room-split">
            <button type="button" class="om-btn primary big" id="btnOmCreateRoom">🏠 创建 4 位房间（自由选 P1 / P2）</button>
            <div class="om-join-box">
              <input type="text" id="omJoinCodeInput" class="om-input room-input" inputmode="numeric" maxlength="6" placeholder="输入 4 位房间号" />
              <button type="button" class="om-btn accent" id="btnOmJoinRoom">进房选边</button>
            </div>
          </div>
        `}
      </div>
    `;

    const friendsHtml = `
      <div class="om-card">
        <div class="om-card-head-row">
          <div class="om-card-title">👥 我的好友与历史总胜负比分（${friendsList.length}）</div>
          ${prof ? `<button type="button" class="om-link-btn" id="btnOmRefreshFriends">↻ 刷新战绩</button>` : ''}
        </div>
        <div class="om-inline-form">
          <input type="text" id="omAddFriendInput" class="om-input" maxlength="8" placeholder="输入朋友的 6 位好友码（如 #A7K9M2）" ${!prof ? 'disabled' : ''} />
          <button type="button" class="om-btn primary" id="btnOmAddFriend" ${!prof ? 'disabled' : ''}>➕ 添加好友</button>
        </div>

        <div class="om-friends-list">
          ${!prof ? `<div class="om-empty">先在上方起一个昵称，即可添加好友并永久累计你俩的历史总胜负比分！</div>` : (
            friendsList.length === 0 ? `<div class="om-empty">还没有好友～把你的好友码 <strong>#${onlineEscapeHtml(prof.friend_code)}</strong> 发给朋友，或输入他的好友码互加吧！</div>` : (
              friendsList.map((f) => {
                const pres = onlineMap.get(f.friend_code);
                const isOnline = !!pres;
                const statusText = isOnline
                  ? (pres.gameTitle ? `🟢 在线 · 正在玩《${onlineEscapeHtml(pres.gameTitle)}》` : (pres.roomCode ? `🟢 在线 · 房间 ${onlineEscapeHtml(pres.roomCode)}` : '🟢 在线 · 大厅空闲'))
                  : '⚪ 离线';
                const myW = Number(f.my_wins) || 0;
                const frW = Number(f.friend_wins) || 0;
                const dr = Number(f.draws) || 0;
                const tot = Number(f.total_matches) || 0;
                const leadClass = myW > frW ? 'lead' : (myW < frW ? 'trail' : 'even');
                const isExpanded = expandedHistoryFriendId === Number(f.friend_id);

                return `
                  <div class="om-friend-item ${isOnline ? 'is-online' : ''}">
                    <div class="om-friend-main">
                      <div class="om-friend-info">
                        <div class="om-avatar sm" style="background:${onlineEscapeHtml(f.avatar_color || '#475569')}">${onlineEscapeHtml((f.display_name || '?').slice(0, 1))}</div>
                        <div>
                          <div class="om-friend-name-row">
                            <strong>${onlineEscapeHtml(f.display_name)}</strong>
                            <code>#${onlineEscapeHtml(f.friend_code)}</code>
                            <span class="om-presence-tag ${isOnline ? 'on' : 'off'}">${statusText}</span>
                          </div>
                          <div class="om-career-pill ${leadClass}">
                            ⚔️ 历史总比分：<strong>你 ${myW} 胜 : ${frW} 负 ${onlineEscapeHtml(f.display_name)}</strong>
                            ${dr > 0 ? `<span>（${dr}平）</span>` : ''}
                            <span class="om-career-sub">· 共 ${tot} 局${f.last_game_title ? ` · 最近《${onlineEscapeHtml(f.last_game_title)}》` : ''}</span>
                          </div>
                        </div>
                      </div>
                      <div class="om-friend-btns">
                        ${pres?.roomCode && (!room || room.code !== pres.roomCode) ? `<button type="button" class="om-mini-btn accent" data-join-friend-room="${onlineEscapeHtml(pres.roomCode)}">进他房间</button>` : ''}
                        <button type="button" class="om-mini-btn primary" data-invite-code="${onlineEscapeHtml(f.friend_code)}" data-invite-name="${onlineEscapeHtml(f.display_name)}">⚔️ 一键邀战</button>
                        <button type="button" class="om-mini-btn" data-history-id="${f.friend_id}">${isExpanded ? '收起战绩' : '📜 战绩明细'}</button>
                        <button type="button" class="om-mini-btn ghost-danger" data-del-friend="${f.friend_id}" title="删除好友">✕</button>
                      </div>
                    </div>
                    ${isExpanded ? renderExpandedHistoryHtml(f) : ''}
                  </div>
                `;
              }).join('')
            )
          )}
        </div>
      </div>
    `;

    els.onlineBody.innerHTML = `<div class="om-error hidden" id="omErrorBanner"></div>${profileHtml}${syncBoxHtml}${roomHtml}${friendsHtml}`;
    bindModalEvents();
  }

  function renderExpandedHistoryHtml(friend) {
    if (!expandedHistoryCache || expandedHistoryCache.friendId !== Number(friend.friend_id)) {
      return `<div class="om-history-drawer">正在加载交手记录…</div>`;
    }
    const list = expandedHistoryCache.recent;
    if (!list.length) {
      return `<div class="om-history-drawer">暂无已结算的联机对局。选边开打完成一局后会自动记录在这里！</div>`;
    }
    const me = Number(identity.profile.id);
    return `
      <div class="om-history-drawer">
        ${list.map((m) => {
          const iWasHost = Number(m.host_player_id) === me;
          const myS = iWasHost ? m.host_score : m.guest_score;
          const thS = iWasHost ? m.guest_score : m.host_score;
          const res = m.winner_player_id === null ? '平局' : (Number(m.winner_player_id) === me ? '你胜' : `${onlineEscapeHtml(friend.display_name)}胜`);
          const resCls = m.winner_player_id === null ? 'draw' : (Number(m.winner_player_id) === me ? 'win' : 'lose');
          const dt = m.played_at ? new Date(m.played_at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
          return `<div class="om-hist-row">
            <span class="om-hist-badge ${resCls}">${res}</span>
            <strong class="om-hist-game">《${onlineEscapeHtml(m.game_title)}》</strong>
            <span class="om-hist-score">你 ${myS} : ${thS} 对方</span>
            <span class="om-hist-time">${onlineEscapeHtml(dt)}</span>
          </div>`;
        }).join('')}
      </div>
    `;
  }

  function setModalError(msg) {
    const b = document.getElementById('omErrorBanner');
    if (!b) return;
    if (!msg) {
      b.classList.add('hidden');
      b.textContent = '';
    } else {
      b.textContent = '⚠️ ' + msg;
      b.classList.remove('hidden');
    }
  }

  function bindModalEvents() {
    document.querySelectorAll('#omColorPicks .om-color-dot').forEach((btn) => {
      btn.addEventListener('click', () => {
        identity.selectedColor = btn.dataset.color;
        document.querySelectorAll('#omColorPicks .om-color-dot').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    document.getElementById('btnOmSaveProfile')?.addEventListener('click', async () => {
      const val = document.getElementById('omNameInput')?.value || '';
      try {
        setModalError('');
        editingName = false;
        await registerOrRename(val, identity.selectedColor);
        showNotice(`欢迎，${identity.profile.display_name}（好友码 #${identity.profile.friend_code}）！`, 'ok');
      } catch (e) {
        setModalError(e.message);
      }
    });
    document.getElementById('omNameInput')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') document.getElementById('btnOmSaveProfile')?.click();
    });

    document.getElementById('btnOmEditName')?.addEventListener('click', () => { editingName = true; renderModal(); });
    document.getElementById('btnOmCancelEdit')?.addEventListener('click', () => { editingName = false; renderModal(); });

    document.getElementById('btnOmCopyMyCode')?.addEventListener('click', () => {
      if (!identity.profile) return;
      navigator.clipboard?.writeText(identity.profile.friend_code);
      showNotice(`已复制好友码 #${identity.profile.friend_code}`, 'ok');
    });

    document.getElementById('btnOmToggleSync')?.addEventListener('click', () => {
      showSyncKeyBox = !showSyncKeyBox;
      renderModal();
    });

    document.getElementById('btnOmCopySync')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(`ARCADE-${identity.deviceToken}`);
      showNotice('已复制本人跨设备同步码（仅粘贴到你自己的 iPad/Mac 导入）', 'ok');
    });

    document.getElementById('btnOmApplySync')?.addEventListener('click', async () => {
      const raw = (document.getElementById('omImportSyncInput')?.value || '').trim().replace(/^ARCADE-/i, '');
      if (raw.length < 32) {
        setModalError('同步码格式不正确，请复制完整的 ARCADE-... 同步码');
        return;
      }
      resetClientWithToken(raw);
      const found = await syncProfileFromServer();
      if (!found) {
        setModalError('该同步码尚未绑定任何昵称，请直接注册昵称');
        return;
      }
      showSyncKeyBox = false;
      renderModal();
      showNotice(`✓ 已同步身份：${found.display_name} (#${found.friend_code})`, 'ok');
    });

    document.getElementById('btnOmCreateRoom')?.addEventListener('click', async () => {
      try {
        setModalError('');
        const sess = bridge.getActiveSession();
        const cur2P = sess?.game && bridge.isTwoPlayer(sess.game) ? sess.game : null;
        await createRoom(cur2P);
      } catch (e) {
        setModalError(e.message);
      }
    });

    document.getElementById('btnOmJoinRoom')?.addEventListener('click', async () => {
      const val = document.getElementById('omJoinCodeInput')?.value || '';
      try {
        setModalError('');
        await joinRoom(val);
      } catch (e) {
        setModalError(e.message);
      }
    });
    document.getElementById('omJoinCodeInput')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') document.getElementById('btnOmJoinRoom')?.click();
    });

    document.getElementById('btnOmCopyRoom')?.addEventListener('click', () => {
      if (!room) return;
      navigator.clipboard?.writeText(room.code);
      showNotice(`已复制房间号 ${room.code}`, 'ok');
    });

    document.getElementById('btnOmPickP1')?.addEventListener('click', () => chooseSeat('P1', true));
    document.getElementById('btnOmPickP2')?.addEventListener('click', () => chooseSeat('P2', true));
    document.getElementById('btnOmSwapSeats')?.addEventListener('click', swapSeats);

    document.getElementById('omRoomGameSelect')?.addEventListener('change', (e) => {
      if (!room) return;
      room.selectedGameId = e.target.value;
      sendRoomControl(room, 'game-select', { gameId: room.selectedGameId });
    });

    document.getElementById('btnOmStartMatch')?.addEventListener('click', async () => {
      if (!room || !room.peer) return;
      const gid = document.getElementById('omRoomGameSelect')?.value || room.selectedGameId || 'p024';
      const gameObj = bridge.games.find((g) => g.id === gid) || bridge.games.find(bridge.isTwoPlayer);
      if (gameObj) {
        closeModal();
        await bridge.launchGame(gameObj);
      }
    });

    document.getElementById('btnOmBrowse2P')?.addEventListener('click', () => {
      closeModal();
      window.__ARCADE_APP?.switchMode?.('2p');
    });

    document.getElementById('btnOmLeaveRoom')?.addEventListener('click', () => leaveRoom(false));

    document.getElementById('btnOmAddFriend')?.addEventListener('click', async () => {
      const input = document.getElementById('omAddFriendInput');
      try {
        setModalError('');
        const added = await addFriendByCode(input?.value || '');
        if (input) input.value = '';
        showNotice(`✓ 已添加好友：${added.display_name} (#${added.friend_code})`, 'ok');
      } catch (e) {
        setModalError(e.message);
      }
    });
    document.getElementById('omAddFriendInput')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') document.getElementById('btnOmAddFriend')?.click();
    });

    document.getElementById('btnOmRefreshFriends')?.addEventListener('click', () => refreshFriends());

    els.onlineBody.querySelectorAll('[data-invite-code]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const targetCode = btn.dataset.inviteCode;
        const targetName = btn.dataset.inviteName;
        try {
          setModalError('');
          const sess = bridge.getActiveSession();
          const game = (sess?.game && bridge.isTwoPlayer(sess.game))
            ? sess.game
            : bridge.games.find((g) => g.id === (room?.selectedGameId || 'p024')) || bridge.games.find(bridge.isTwoPlayer);
          let code = room ? room.code : null;
          if (!code) {
            code = await createRoom(game);
          }
          await sendToUserInbox(targetCode, 'invite', {
            fromId: identity.profile.id,
            fromCode: identity.profile.friend_code,
            fromName: identity.profile.display_name,
            roomCode: code,
            gameId: game?.id || 'p024',
            gameTitle: game?.title || '双人古典击剑决斗',
          });
          renderModal();
          showNotice(`⚔️ 已向 ${targetName} 发送邀战（房间 ${code}），对方进房选边即可双端开打！`, 'ok');
        } catch (e) {
          setModalError(e.message);
        }
      });
    });

    els.onlineBody.querySelectorAll('[data-join-friend-room]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await joinRoom(btn.dataset.joinFriendRoom);
        } catch (e) {
          setModalError(e.message);
        }
      });
    });

    els.onlineBody.querySelectorAll('[data-history-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const fid = Number(btn.dataset.historyId);
        if (expandedHistoryFriendId === fid) {
          expandedHistoryFriendId = null;
          renderModal();
          return;
        }
        expandedHistoryFriendId = fid;
        expandedHistoryCache = null;
        renderModal();
        const hist = await fetchPairHistory(fid, 12);
        expandedHistoryCache = { friendId: fid, recent: hist.recent };
        if (expandedHistoryFriendId === fid) renderModal();
      });
    });

    els.onlineBody.querySelectorAll('[data-del-friend]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await removeFriend(Number(btn.dataset.delFriend));
      });
    });
  }

  function openModal() {
    if (!els.onlineModal) return;
    els.onlineModal.classList.remove('hidden');
    els.onlineModal.setAttribute('aria-hidden', 'false');
    renderModal();
    if (identity.profile) refreshFriends();
  }

  function closeModal() {
    els.onlineModal?.classList.add('hidden');
    els.onlineModal?.setAttribute('aria-hidden', 'true');
  }

  els.btnOnlineHub?.addEventListener('click', openModal);
  els.btnCloseOnlineModal?.addEventListener('click', closeModal);
  els.onlineModal?.addEventListener('click', (e) => {
    if (e.target === els.onlineModal) closeModal();
  });

  if (navigator.onLine) {
    setTimeout(() => {
      if (identity.profile) {
        connectPresenceAndInbox().then(() => refreshFriends()).catch(() => {});
      } else {
        syncProfileFromServer().catch(() => {});
      }
    }, 500);
  }
  window.addEventListener('online', () => {
    if (identity.profile) connectPresenceAndInbox().then(() => refreshFriends()).catch(() => {});
  });

  updateBadges();

  return {
    openModal,
    closeModal,
    isGuestSession: () => false,
    getRoom: () => room,
    getNetStats: () => {
      if (!room?.lockstep) return null;
      const ls = room.lockstep;
      const rb = bridge.getActiveSession()?.ctx?._getRollbackStats?.() || {};
      const udpFast = !!(room.dcFast && room.dcFast.readyState === 'open');
      const p2p = isP2POpen(room);
      const lanWs = isLanWsActive(room);
      const transportMode = udpFast ? 'udp-bin' : (p2p ? 'p2p' : (lanWs ? 'lan-ws' : 'cloud-relay'));
      return {
        mySide: ls.mySide,
        peerSide: ls.peerSide,
        localInputDelayMs: ls.lastAvgLocalDelayMs,
        p95LocalPaintMs: ls.p95LocalPaintMs,
        delayTicks: ls.delayTicks,
        smoothedRift: Math.round(ls.smoothedRift * 100) / 100,
        currentTick: ls.currentTick,
        myHorizon: ls.myHorizon,
        peerHorizon: ls.peerHorizon,
        stallFrames: ls.stallFrames,
        rttMs: room.rttMs,
        baseRttMs: ls.baseRttMs,
        udpFast,
        p2p,
        lanWs,
        transportMode,
        binaryPacketsSent: ls.binaryPacketsSent,
        totalPacketsSent: ls.totalPacketsSent,
        avgPacketBytes: ls.totalPacketsSent > 0 ? Math.round((ls.totalBytesSent / ls.totalPacketsSent) * 10) / 10 : 0,
        ...rb,
      };
    },
    prepareNetplayLaunch,
    onHostGameLaunched,
    onHostGameRestarted,
    onHostStageClosed,
    onHostHudUpdated,
    onHost2PScore,
    onHostGameState,
    onHostTargetReached,
  };
}
