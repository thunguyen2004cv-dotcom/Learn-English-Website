const TOKEN_KEY = 'educlass_token';
const USER_KEY = 'educlass_user';
const TAB_LOGGED_OUT_KEY = 'educlass_tab_logged_out';

/**
 * Đảm bảo mỗi tab trình duyệt giữ phiên đăng nhập độc lập trong sessionStorage,
 * đồng thời tự động khôi phục từ localStorage khi mở tab mới lần đầu.
 * Nhờ đó Sinh viên, Giảng viên và Admin có thể mở song song nhiều tab trên cùng trình duyệt
 * mà không bao giờ ghi đè JWT của nhau.
 */
const hydrateTabSessionIfNeeded = () => {
  try {
    if (sessionStorage.getItem(TOKEN_KEY)) return;
    if (sessionStorage.getItem(TAB_LOGGED_OUT_KEY) === '1') return;

    const fallbackToken = localStorage.getItem(TOKEN_KEY);
    const fallbackUser = localStorage.getItem(USER_KEY);
    if (fallbackToken) {
      sessionStorage.setItem(TOKEN_KEY, fallbackToken);
      if (fallbackUser) {
        sessionStorage.setItem(USER_KEY, fallbackUser);
      }
    }
  } catch {
    // Bỏ qua nếu trình duyệt chặn storage
  }
};

export const getAuthToken = () => {
  try {
    hydrateTabSessionIfNeeded();
    return sessionStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
};

export const getStoredUser = () => {
  try {
    hydrateTabSessionIfNeeded();
    const raw = sessionStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const saveAuthSession = (token, user) => {
  try {
    sessionStorage.removeItem(TAB_LOGGED_OUT_KEY);
    sessionStorage.setItem(TOKEN_KEY, token);
    sessionStorage.setItem(USER_KEY, JSON.stringify(user));

    // Lưu bản gần nhất vào localStorage để mở lại trình duyệt vẫn giữ đăng nhập
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // ignore
  }
};

export const updateStoredUser = (user) => {
  try {
    const serialized = JSON.stringify(user);
    sessionStorage.setItem(USER_KEY, serialized);

    const tabToken = sessionStorage.getItem(TOKEN_KEY);
    if (tabToken && localStorage.getItem(TOKEN_KEY) === tabToken) {
      localStorage.setItem(USER_KEY, serialized);
    }
  } catch {
    // ignore
  }
};

export const clearAuthSession = () => {
  try {
    const currentTabToken = sessionStorage.getItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    sessionStorage.setItem(TAB_LOGGED_OUT_KEY, '1');

    // Chỉ xóa localStorage nếu nó đang giữ cùng token với tab vừa đăng xuất
    if (!currentTabToken || localStorage.getItem(TOKEN_KEY) === currentTabToken) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
  } catch {
    // ignore
  }
};

