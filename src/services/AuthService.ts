interface User {
  id: string;
  email: string;
  name: string;
}
interface SessionData {
  token: string;
  user: User;
  expiresAt: number;
}
class AuthService {
  private static SESSION_KEY = 'app_session';
  private static TOKEN_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 hours
  static login(email: string, password: string): Promise<SessionData> {
    return new Promise((resolve, reject) => {
      // Simulate API delay
      setTimeout(() => {
        // Mock validation - in real app, this would be an API call
        if (email && password.length >= 6) {
          const sessionData: SessionData = {
            token: this.generateMockToken(),
            user: {
              id: 'user_' + Date.now(),
              email,
              name: email.split('@')[0]
            },
            expiresAt: Date.now() + this.TOKEN_EXPIRY_MS
          };
          this.setSession(sessionData);
          resolve(sessionData);
        } else {
          reject(new Error('Invalid email or password'));
        }
      }, 800);
    });
  }
  static signup(name: string, email: string, password: string): Promise<SessionData> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (name && email && password.length >= 6) {
          const sessionData: SessionData = {
            token: this.generateMockToken(),
            user: {
              id: 'user_' + Date.now(),
              email,
              name
            },
            expiresAt: Date.now() + this.TOKEN_EXPIRY_MS
          };
          this.setSession(sessionData);
          resolve(sessionData);
        } else {
          reject(new Error('All fields are required and password must be at least 6 characters'));
        }
      }, 800);
    });
  }
  static forgotPassword(email: string): Promise<void> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (email) {
          resolve();
        } else {
          reject(new Error('Email is required'));
        }
      }, 800);
    });
  }
  static resetPassword(token: string, newPassword: string): Promise<void> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (token && newPassword.length >= 6) {
          resolve();
        } else {
          reject(new Error('Invalid reset token or password too short'));
        }
      }, 800);
    });
  }
  static logout(): void {
    localStorage.removeItem(this.SESSION_KEY);
  }
  static getSession(): SessionData | null {
    try {
      const sessionStr = localStorage.getItem(this.SESSION_KEY);
      if (!sessionStr) return null;
      const session: SessionData = JSON.parse(sessionStr);
      // Check if token is expired
      if (Date.now() > session.expiresAt) {
        this.logout();
        return null;
      }
      return session;
    } catch {
      this.logout();
      return null;
    }
  }
  static isAuthenticated(): boolean {
    return this.getSession() !== null;
  }
  static getCurrentUser(): User | null {
    const session = this.getSession();
    return session?.user || null;
    }
  static getToken(): string | null {
    const session = this.getSession();
    return session?.token || null;
  }
  private static setSession(sessionData: SessionData): void {
    localStorage.setItem(this.SESSION_KEY, JSON.stringify(sessionData));
  }
  private static generateMockToken(): string {
    return 'token_' + Math.random().toString(36).substr(2) + Date.now().toString(36);
  }
}
export default AuthService;
