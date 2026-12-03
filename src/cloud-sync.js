/**
 * Cloud Sync Client for Cloudflare Pages Functions + Cloudflare D1
 * Automatically uses /api/presets and /api/maps when deployed on Cloudflare Pages with D1 bound,
 * and falls back gracefully to localStorage during local static preview.
 */

const LOCAL_PRESETS_KEY = 'roborave_custom_presets_v1';
const LOCAL_MAPS_KEY = 'roborave_custom_maps_v1';

class CloudSync {
  constructor() {
    this.isCloudAvailable = false;
  }

  _readLocal(key) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  _writeLocal(key, list) {
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch {
      // ignore quota errors
    }
  }

  async fetchPresets() {
    try {
      const res = await fetch('/api/presets', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.ok && Array.isArray(data.presets)) {
          this.isCloudAvailable = true;
          return data.presets;
        }
      }
    } catch {
      // local static preview fallback
    }
    this.isCloudAvailable = false;
    return this._readLocal(LOCAL_PRESETS_KEY);
  }

  async addPreset(name, config) {
    if (this.isCloudAvailable) {
      const res = await fetch('/api/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, config }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || '雲端儲存失敗');
      }
      return data.preset;
    }

    const list = this._readLocal(LOCAL_PRESETS_KEY);
    const item = {
      id: `local-preset-${Date.now()}`,
      name,
      config,
      createdAt: Date.now(),
      builtin: false,
      cloud: false,
    };
    list.unshift(item);
    this._writeLocal(LOCAL_PRESETS_KEY, list);
    return item;
  }

  async deletePreset(id) {
    if (this.isCloudAvailable) {
      const res = await fetch(`/api/presets?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('雲端刪除失敗');
      return;
    }
    const next = this._readLocal(LOCAL_PRESETS_KEY).filter((p) => p.id !== id);
    this._writeLocal(LOCAL_PRESETS_KEY, next);
  }

  async fetchCustomMaps() {
    try {
      const res = await fetch('/api/maps', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.ok && Array.isArray(data.maps)) {
          this.isCloudAvailable = true;
          return data.maps;
        }
      }
    } catch {
      // local static preview fallback
    }
    return this._readLocal(LOCAL_MAPS_KEY);
  }

  async addCustomMap(boards, turns) {
    const cleanTurns = turns.map((t) => ({
      angle: Number(t.angle),
      dir: t.dir,
      label: `${t.dir === 'R' ? '右轉' : '左轉'} ${Number(t.angle)}°`,
    }));

    if (this.isCloudAvailable) {
      const res = await fetch('/api/maps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ boards, turns: cleanTurns }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || '雲端儲存迷宮失敗');
      }
      return data.map;
    }

    const list = this._readLocal(LOCAL_MAPS_KEY);
    const item = {
      id: `U${String(Date.now()).slice(-5)}`,
      boards,
      turns: cleanTurns,
      counts: {
        board46: boards.filter((b) => b === 46).length,
        board76: boards.filter((b) => b === 76).length,
        board134: boards.filter((b) => b === 134).length,
        turn45: cleanTurns.filter((t) => t.angle === 45).length,
        turn90: cleanTurns.filter((t) => t.angle === 90).length,
        turn135: cleanTurns.filter((t) => t.angle === 135).length,
      },
      createdAt: Date.now(),
      cloud: false,
    };
    list.unshift(item);
    this._writeLocal(LOCAL_MAPS_KEY, list);
    return item;
  }
}

export const cloudSync = new CloudSync();
