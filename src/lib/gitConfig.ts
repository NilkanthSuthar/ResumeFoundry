interface GitConfig {
  repoUrl: string;
  branch: string;
  token: string;
  isConnected: boolean;
}

const STORAGE_KEY = 'git_config';

export const gitConfigStorage = {
  save: (config: GitConfig): void => {
    if (typeof window !== 'undefined') {
      // Simple base64 encoding for basic obfuscation (not true encryption)
      const encoded = btoa(JSON.stringify(config));
      localStorage.setItem(STORAGE_KEY, encoded);
    }
  },

  load: (): GitConfig | null => {
    if (typeof window !== 'undefined') {
      const encoded = localStorage.getItem(STORAGE_KEY);
      if (encoded) {
        try {
          return JSON.parse(atob(encoded));
        } catch {
          return null;
        }
      }
    }
    return null;
  },

  clear: (): void => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
    }
  },

  isConnected: (): boolean => {
    const config = gitConfigStorage.load();
    return config?.isConnected || false;
  }
};

export type { GitConfig };

