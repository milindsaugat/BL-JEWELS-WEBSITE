import { createSharedRead } from './sharedRead';
import axios from 'axios';

const getApiBaseUrl = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return 'https://server-orpin-three-43.vercel.app/api/v1';
  }
  return 'http://localhost:5000/api/v1';
};

const API_BASE_URL = getApiBaseUrl();

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('bl_access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const reqUrl = String(error.config?.url || '');
    const isAuthAttempt = /\/auth\/(login|register|forgot-password|verify-otp|reset-password)/.test(reqUrl);
    if (error.response?.status === 401 && !isAuthAttempt && localStorage.getItem('bl_access_token')) {
      localStorage.removeItem('bl_access_token');
      localStorage.removeItem('bl_user');
    }
    return Promise.reject(error);
  }
);

const shareRead = createSharedRead();
const readPublic = (path, ttl = 0) => {
  const token = localStorage.getItem('bl_access_token') || '';
  return shareRead(path + ':' + token, () => api.get(path, { timeout: 15000 }).then(res => res.data), ttl);
};

export const productService = {
  getProducts: (params) => api.get('/products', { params }).then(res => res.data),
  getFeatured: () => readPublic('/products/featured', 60_000),
  getNewArrivals: () => readPublic('/products/new-arrivals', 60_000),
  getProductBySlug: (slug) => readPublic(`/products/${encodeURIComponent(slug)}`, 30_000),
  getProductsByIds: (ids) => ids.length ? readPublic(`/products/by-ids?ids=${ids.join(',')}`, 30_000) : Promise.resolve({ products: [] }),
  createProduct: (data) => api.post('/products', data).then(res => res.data),
  updateProduct: (id, data) => api.put(`/products/${id}`, data).then(res => res.data),
  deleteProduct: (id) => api.delete(`/products/${id}`).then(res => res.data),
};

export const categoryService = {
  getCategories: () => readPublic('/categories', 120_000),
  getCategoryBySlug: (slug) => readPublic(`/categories/${slug}`, 60_000),
};

export const occasionService = {
  getOccasions: () => readPublic('/occasions', 120_000),
};

export const authService = {
  login: (credentials) => api.post('/auth/login', credentials).then(res => res.data),
  verifyLoginOtp: (data) => api.post('/auth/login-verify', data).then(res => res.data),
  register: (userData) => api.post('/auth/register', userData).then(res => res.data),
  initiateRegister: (userData) => api.post('/auth/register-otp', userData).then(res => res.data),
  verifyRegisterOtp: (data) => api.post('/auth/register-verify', data).then(res => res.data),
  resendAuthOtp: (data) => api.post('/auth/resend-otp', data).then(res => res.data),
  getMe: () => api.get('/auth/me').then(res => res.data),
  logout: () => api.post('/auth/logout').then(res => res.data),
  toggleWishlist: (productId) => api.post('/auth/wishlist/toggle', { productId }).then(res => res.data),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }).then(res => res.data),
  verifyOtp: (email, otp) => api.post('/auth/verify-otp', { email, otp }).then(res => res.data),
  resetPassword: (email, otp, newPassword) => api.post('/auth/reset-password', { email, otp, newPassword }).then(res => res.data),
  changePasswordOtp: () => api.post('/auth/change-password-otp').then(res => res.data),
  changePassword: (otp, newPassword) => api.post('/auth/change-password', { otp, newPassword }).then(res => res.data),
};

export const orderService = {
  createOrder: (orderData) => api.post('/orders/create', orderData).then(res => res.data),
  getMyOrders: () => api.get('/orders/my').then(res => res.data),
  getOrderById: (id) => api.get(`/orders/${id}`).then(res => res.data),
  getAllOrders: () => api.get('/orders').then(res => res.data),
  updateStatus: (id, statusData) => api.patch(`/orders/${id}/status`, statusData).then(res => res.data),
  markViewed: (id) => api.patch(`/orders/${id}/view`).then(res => res.data),
  markAllViewed: () => api.post('/orders/mark-all-viewed').then(res => res.data),
  cancelUnpaidOrder: (id, reason = 'Razorpay payment cancelled or failed before completion') =>
    api.post(`/auth/orders/${id}/action`, { action: 'cancel', reason }).then(res => res.data),
};

export const couponService = {
  getCoupons: () => api.get('/coupons').then(res => res.data),
  getPublicCoupons: () => readPublic('/coupons/public', 60_000),
  validateCoupon: (data) => api.post('/coupons/validate', data).then(res => res.data),
  createCoupon: (data) => api.post('/coupons', data).then(res => res.data),
  updateCoupon: (id, data) => api.put(`/coupons/${id}`, data).then(res => res.data),
  deleteCoupon: (id) => api.delete(`/coupons/${id}`).then(res => res.data),
};

export const offerService = {
  getActiveOffers: () => readPublic('/offers/active', 60_000),
  getOffers: () => api.get('/offers').then(res => res.data),
  createOffer: (data) => api.post('/offers', data).then(res => res.data),
  updateOffer: (id, data) => api.put(`/offers/${id}`, data).then(res => res.data),
  deleteOffer: (id) => api.delete(`/offers/${id}`).then(res => res.data),
};

export const paymentService = {
  createRazorpayOrder: (data) => api.post('/payments/create-order', data).then(res => res.data),
  verifyPayment: (data) => api.post('/payments/verify', data).then(res => res.data),
  validateCoupon: (data) => api.post('/coupons/validate', data).then(res => res.data),
};

export const bannerService = {
  getBanners: () => readPublic('/banners', 120_000),
  getAllBanners: () => api.get('/banners/all').then(res => res.data),
  createBanner: (data) => api.post('/banners', data).then(res => res.data),
  updateBanner: (id, data) => api.put(`/banners/${id}`, data).then(res => res.data),
  deleteBanner: (id) => api.delete(`/banners/${id}`).then(res => res.data),
};

export const rateService = {
  getLiveRates: () => shareRead('rates/live', () => api.get('/rates/live', { timeout: 15000 }).then(res => res.data), 15_000),
};

export const reviewService = {
  getFeaturedReviews: () => readPublic('/reviews', 120_000),
  getProductReviews: (productId) => api.get(`/reviews/${productId}`).then(res => res.data),
  addReview: (productId, data) => api.post(`/reviews/${productId}`, data).then(res => res.data),
};

export const settingService = {
  getSettings: () => readPublic('/settings', 120_000),
  updateSettings: (data) => api.put('/settings', data).then(res => res.data),
};

export const blogService = {
  getBlogs: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.category && params.category !== 'all') qs.set('category', params.category);
    if (params.search) qs.set('search', params.search);
    if (params.limit) qs.set('limit', String(params.limit));
    const q = qs.toString();
    return readPublic(`/blogs${q ? `?${q}` : ''}`, 60_000);
  },
  getBlogBySlug: (slug) => readPublic(`/blogs/${encodeURIComponent(slug)}`, 60_000),
};

export const aiService = {
  chat: (messages, context) => api.post('/ai/chat', { messages, context }).then(res => res.data),
  searchSuggest: (query) => api.post('/ai/search-suggest', { query }).then(res => res.data),
  generateDescription: (details) => api.post('/ai/generate-description', details).then(res => res.data),
};

export const userService = {
  getUsers: (params) => api.get('/users', { params }).then(res => res.data),
  getUserStats: () => api.get('/users/stats').then(res => res.data),
  getUserById: (id) => api.get(`/users/${id}`).then(res => res.data),
  updateUser: (id, data) => api.put(`/users/${id}`, data).then(res => res.data),
  updateStatus: (id, isActive) => api.patch(`/users/${id}/status`, { isActive }).then(res => res.data),
  updateRole: (id, role) => api.patch(`/users/${id}/role`, { role }).then(res => res.data),
  deleteUser: (id) => api.delete(`/users/${id}`).then(res => res.data),
  markViewed: (id) => api.patch(`/users/${id}/view`).then(res => res.data),
  markAllViewed: () => api.post('/users/mark-all-viewed').then(res => res.data),
};

export const uploadService = {
  uploadImage: (file, folder = 'bl-jewels/uploads') => {
    const formData = new FormData();
    formData.append('image', file);
    formData.append('folder', folder);
    return api.post('/upload/single', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(res => res.data);
  },
  uploadMultiple: (files, folder = 'bl-jewels/products') => {
    const formData = new FormData();
    Array.from(files).forEach(f => formData.append('images', f));
    formData.append('folder', folder);
    return api.post('/upload/multiple', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(res => res.data);
  },
  deleteAsset: (publicId, url) => api.delete('/upload/asset', { data: { publicId, url } }).then(res => res.data),
};

export const ticketService = {
  submitContact: (data) => api.post('/tickets/contact', data).then(res => res.data),
  getMyTickets: () => api.get('/tickets/my').then(res => res.data),
  createMyTicket: (data) => api.post('/tickets/my', data).then(res => res.data),
  replyMyTicket: (id, payload) => {
    const body = typeof payload === 'string' ? { message: payload } : payload;
    return api.post(`/tickets/my/${id}/reply`, body).then(res => res.data);
  },
};

export const checkoutUploadService = {
  uploadPaymentProof: (file) => {
    const formData = new FormData();
    formData.append('image', file);
    formData.append('folder', 'bl-jewels/payment-proofs');
    return api.post('/upload/single', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(res => res.data);
  },
};

export const legalService = {
  getPublicPages: () => readPublic('/legal', 120_000),
  getPageBySlug: (slug) => readPublic(`/legal/${slug}`, 120_000),
};

export const settingsService = settingService;

export const gullakService = {
  getConfig: () => readPublic('/gullak/config', 120_000),
  lookupById: (gullakId) =>
    api.get(`/gullak/lookup/${encodeURIComponent(String(gullakId || '').trim().toUpperCase())}`).then((res) => res.data),
  initPay: (data) => api.post('/gullak/pay/init', data).then((res) => res.data),
  verifyPay: (data) => api.post('/gullak/pay/verify', data).then((res) => res.data),
  initEnrollPay: (monthlyAmount) => api.post('/gullak/enroll/init-payment', { monthlyAmount }).then((res) => res.data),
  sendEnrollEmailOtp: (data) => api.post('/gullak/enroll/send-email-otp', data).then((res) => res.data),
  verifyEnrollEmailOtp: (data) => api.post('/gullak/enroll/verify-email-otp', data).then((res) => res.data),
  enroll: (data) => api.post('/gullak/enroll', data).then((res) => res.data),
  getMyPlans: () => api.get('/gullak/my').then((res) => res.data),
  submitKyc: (id, data) => api.post(`/gullak/my/${id}/kyc`, data).then((res) => res.data),
  redeemEarly: (id) => api.post(`/gullak/my/${id}/redeem-early`).then((res) => res.data),
  cancelPlan: (id, reason) => api.post(`/gullak/my/${id}/cancel`, { reason }).then((res) => res.data),
};
