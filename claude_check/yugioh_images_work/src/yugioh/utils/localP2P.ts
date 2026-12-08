import { P2PSyncPayload, DeckPreset } from '../types/game';

interface AndroidNetBridge {
  isAvailable?: () => boolean;
  getLocalIp?: () => string;
  startHost?: (roomCode: string, initialPayloadJson: string) => void;
  stopHost?: () => void;
  discoverHost?: () => string; // returns JSON "{ip, roomCode}" or ""
  joinHost?: (ip: string, guestDeckJson: string) => boolean;
  sendMessage?: (jsonMsg: string) => void;
  pollMessages?: () => string; // returns JSON array of received strings
}

declare global {
  interface Window {
    AndroidNet?: AndroidNetBridge;
  }
}

export type P2PModeType = 'android_lan' | 'webrtc_lan' | 'broadcast';

// ترميز base64 حديث يدعم كل المحارف (بديل escape/unescape المهملة)
function b64encodeUnicode(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  bytes.forEach(b => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin);
}

function b64decodeUnicode(b64: string): string {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export interface DiscoveredRoom {
  ip: string;
  roomCode: string;
}

class LocalP2PManager {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private bc: BroadcastChannel | null = null;
  private pollTimer: number | null = null;
  private mode: P2PModeType = 'webrtc_lan';
  private onMessageCallback: ((msg: P2PSyncPayload) => void) | null = null;
  private onConnectedCallback: ((guestInfo?: { deck: DeckPreset }) => void) | null = null;
  public isHost: boolean = false;
  public roomCode: string = '';

  public hasNativeAndroidNet(): boolean {
    return typeof window !== 'undefined' && !!window.AndroidNet && !!window.AndroidNet.startHost;
  }

  public getLocalIp(): string {
    if (this.hasNativeAndroidNet() && window.AndroidNet?.getLocalIp) {
      return window.AndroidNet.getLocalIp() || '192.168.43.1';
    }
    return '192.168.43.1';
  }

  public onMessage(cb: (msg: P2PSyncPayload) => void) {
    this.onMessageCallback = cb;
  }

  public onConnected(cb: (guestInfo?: { deck: DeckPreset }) => void) {
    this.onConnectedCallback = cb;
  }

  public disconnect() {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.dc) {
      this.dc.close();
      this.dc = null;
    }
    if (this.pc) {
      this.pc.close();
      this.pc = null;
    }
    if (this.bc) {
      this.bc.close();
      this.bc = null;
    }
    if (this.hasNativeAndroidNet() && window.AndroidNet?.stopHost) {
      window.AndroidNet.stopHost();
    }
    this.onMessageCallback = null;
    this.onConnectedCallback = null;
  }

  // Host via Native Android Hotspot/Wi-Fi Bridge
  public startAndroidHost(roomCode: string, hostDeck: DeckPreset) {
    this.disconnect();
    this.isHost = true;
    this.roomCode = roomCode;
    this.mode = 'android_lan';

    window.AndroidNet?.startHost?.(roomCode, JSON.stringify({ deck: hostDeck }));

    this.pollTimer = window.setInterval(() => {
      const raw = window.AndroidNet?.pollMessages?.();
      if (!raw) return;
      try {
        const list: string[] = JSON.parse(raw);
        for (const str of list) {
          const parsed = JSON.parse(str);
          if (parsed.__type === 'GUEST_JOINED') {
            this.onConnectedCallback?.({ deck: parsed.deck });
          } else {
            this.onMessageCallback?.(parsed as P2PSyncPayload);
          }
        }
      } catch {
        // ignore malformed poll packet
      }
    }, 250);
  }

  public discoverAndroidRooms(): DiscoveredRoom[] {
    if (!this.hasNativeAndroidNet() || !window.AndroidNet?.discoverHost) return [];
    const raw = window.AndroidNet.discoverHost();
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.ip && parsed.roomCode) {
        return [parsed];
      }
    } catch {
      // ignore
    }
    return [];
  }

  public joinAndroidHost(ip: string, guestDeck: DeckPreset): { ok: boolean; hostDeck?: DeckPreset } {
    this.disconnect();
    this.isHost = false;
    this.mode = 'android_lan';

    const ok = window.AndroidNet?.joinHost?.(ip, JSON.stringify({ __type: 'GUEST_JOINED', deck: guestDeck }));
    if (!ok) return { ok: false };

    this.pollTimer = window.setInterval(() => {
      const raw = window.AndroidNet?.pollMessages?.();
      if (!raw) return;
      try {
        const list: string[] = JSON.parse(raw);
        for (const str of list) {
          const parsed = JSON.parse(str);
          if (parsed.deck && !parsed.type) {
            this.onConnectedCallback?.({ deck: parsed.deck });
          } else {
            this.onMessageCallback?.(parsed as P2PSyncPayload);
          }
        }
      } catch {
        // ignore
      }
    }, 250);

    return { ok: true };
  }

  // Host via Serverless Offline WebRTC (iceServers: [] works over Hotspot / Local Wi-Fi with zero internet!)
  public async createWebRTCOffer(roomCode: string, hostDeck: DeckPreset): Promise<string> {
    this.disconnect();
    this.isHost = true;
    this.roomCode = roomCode;
    this.mode = 'webrtc_lan';

    // Also open BroadcastChannel for same-device testing
    this.setupBroadcastChannel(roomCode, hostDeck);

    const pc = new RTCPeerConnection({ iceServers: [] });
    this.pc = pc;

    const dc = pc.createDataChannel('yugioh-duel', { ordered: true });
    this.dc = dc;
    this.bindDataChannel(dc, hostDeck);

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    await this.waitForIceComplete(pc);
    const payload = {
      s: pc.localDescription?.sdp,
      t: pc.localDescription?.type,
      d: {
        id: hostDeck.id,
        name: hostDeck.name,
        character: hostDeck.character,
        avatar: hostDeck.avatar,
      },
      r: roomCode,
    };
    return 'YGO1:' + b64encodeUnicode(JSON.stringify(payload));
  }

  public async acceptWebRTCOfferAndCreateAnswer(
    offerToken: string,
    guestDeck: DeckPreset
  ): Promise<{ answerToken: string; hostDeckId: string; hostCharacter: string }> {
    this.disconnect();
    this.isHost = false;
    this.mode = 'webrtc_lan';

    const clean = offerToken.trim().replace(/^YGO1:/, '');
    const decoded = JSON.parse(b64decodeUnicode(clean));
    this.roomCode = decoded.r || 'DUEL';

    const pc = new RTCPeerConnection({ iceServers: [] });
    this.pc = pc;

    pc.ondatachannel = event => {
      this.dc = event.channel;
      this.bindDataChannel(event.channel, guestDeck);
    };

    await pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: decoded.s }));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await this.waitForIceComplete(pc);

    const ansPayload = {
      s: pc.localDescription?.sdp,
      t: pc.localDescription?.type,
      d: {
        id: guestDeck.id,
        name: guestDeck.name,
        character: guestDeck.character,
        avatar: guestDeck.avatar,
      },
    };

    return {
      answerToken: 'YGO2:' + b64encodeUnicode(JSON.stringify(ansPayload)),
      hostDeckId: decoded.d?.id || 'yugi',
      hostCharacter: decoded.d?.character || 'اللاعب المضيف',
    };
  }

  public async completeWebRTCAnswer(answerToken: string): Promise<{ guestDeckId: string; guestCharacter: string }> {
    if (!this.pc) throw new Error('لم يتم إنشاء غرفة WebRTC!');
    const clean = answerToken.trim().replace(/^YGO2:/, '');
    const decoded = JSON.parse(b64decodeUnicode(clean));
    await this.pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: decoded.s }));
    return {
      guestDeckId: decoded.d?.id || 'kaiba',
      guestCharacter: decoded.d?.character || 'اللاعب المنضم',
    };
  }

  private setupBroadcastChannel(roomCode: string, myDeck: DeckPreset) {
    if (typeof BroadcastChannel === 'undefined') return;
    this.bc = new BroadcastChannel(`yugioh_local_${roomCode}`);
    this.bc.onmessage = e => {
      const data = e.data;
      if (data?.__bcType === 'JOIN') {
        this.bc?.postMessage({ __bcType: 'HOST_ACK', deck: myDeck });
        this.onConnectedCallback?.({ deck: data.deck });
      } else if (data?.__bcType === 'HOST_ACK') {
        this.onConnectedCallback?.({ deck: data.deck });
      } else if (data?.type) {
        this.onMessageCallback?.(data as P2PSyncPayload);
      }
    };
  }

  public joinBroadcastRoom(roomCode: string, guestDeck: DeckPreset) {
    this.disconnect();
    this.isHost = false;
    this.roomCode = roomCode;
    this.mode = 'broadcast';
    this.setupBroadcastChannel(roomCode, guestDeck);
    this.bc?.postMessage({ __bcType: 'JOIN', deck: guestDeck });
  }

  private bindDataChannel(dc: RTCDataChannel, myDeck: DeckPreset) {
    dc.onopen = () => {
      dc.send(JSON.stringify({ __type: 'HANDSHAKE_DECK', deck: myDeck }));
      this.onConnectedCallback?.();
    };
    dc.onmessage = ev => {
      try {
        const parsed = JSON.parse(ev.data);
        if (parsed.__type === 'HANDSHAKE_DECK') {
          this.onConnectedCallback?.({ deck: parsed.deck });
        } else {
          this.onMessageCallback?.(parsed as P2PSyncPayload);
        }
      } catch {
        // ignore invalid message
      }
    };
  }

  private waitForIceComplete(pc: RTCPeerConnection): Promise<void> {
    return new Promise(resolve => {
      if (pc.iceGatheringState === 'complete') {
        resolve();
        return;
      }
      const timeout = window.setTimeout(() => resolve(), 1500);
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === 'complete') {
          window.clearTimeout(timeout);
          resolve();
        }
      };
    });
  }

  public send(payload: P2PSyncPayload) {
    const json = JSON.stringify(payload);
    if (this.mode === 'android_lan' && this.hasNativeAndroidNet()) {
      window.AndroidNet?.sendMessage?.(json);
    }
    if (this.dc && this.dc.readyState === 'open') {
      this.dc.send(json);
    }
    if (this.bc) {
      this.bc.postMessage(payload);
    }
  }
}

export const localP2P = new LocalP2PManager();
