import axios from 'axios';
import { clearAuthSession, getAuthToken } from '../utils/authStorage';

const API_BASE = import.meta.env.VITE_API_URL || '';

const axiosClient = axios.create({
  baseURL: `${API_BASE}/api`,
});

axiosClient.interceptors.request.use(
  (config) => {
    const token = getAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

axiosClient.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const status = error.response?.status;
    let responseData = error.response?.data;

    // Giải mã thông báo lỗi JSON nếu API trả về lỗi khi gọi với responseType: 'blob' (PDF/CSV)
    if (
      typeof Blob !== 'undefined' &&
      responseData instanceof Blob &&
      (responseData.type?.includes('application/json') || responseData.size < 4096)
    ) {
      try {
        const text = await responseData.text();
        const parsed = JSON.parse(text);
        if (parsed && typeof parsed === 'object') {
          responseData = parsed;
        }
      } catch {
        // Giữ nguyên nếu không phải JSON
      }
    }

    const message =
      responseData?.message || 'Không thể kết nối đến máy chủ. Vui lòng thử lại.';

    // Nếu token hết hạn hoặc tài khoản bị Admin khóa khi đang sử dụng -> xóa phiên tab hiện tại
    if (status === 401 && getAuthToken()) {
      clearAuthSession();
      window.dispatchEvent(new CustomEvent('educlass:unauthorized'));
    } else if (status === 403 && message.includes('Yêu cầu vai trò')) {
      // Đồng bộ lại thông tin người dùng nếu trạng thái giao diện lệch với JWT hiện tại
      window.dispatchEvent(new CustomEvent('educlass:sync-auth'));
    }

    return Promise.reject(new Error(message));
  }
);

export const getAssetUrl = (path) => {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`;
};

export default axiosClient;
