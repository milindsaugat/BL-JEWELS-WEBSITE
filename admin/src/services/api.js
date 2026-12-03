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
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('bl_admin_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('bl_admin_token');
      localStorage.removeItem('bl_admin_user');
      if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
        window.location.href = '/login?expired=1';
      }
    }
    return Promise.reject(error);
  }
);

export const authService = {
  login: (credentials) => api.post('/auth/login', credentials).then(res => res.data),
  logout: () => api.post('/auth/logout').then(res => res.data),
  getMe: () => api.get('/auth/me').then(res => res.data),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }).then(res => res.data),
  verifyOtp: (email, otp) => api.post('/auth/verify-otp', { email, otp }).then(res => res.data),
  resetPassword: (email, otp, newPassword) => api.post('/auth/reset-password', { email, otp, newPassword }).then(res => res.data),
  requestCredentialOtp: (data = {}) => api.post('/auth/admin/request-credential-otp', data).then(res => res.data),
  updateCredentials: (data) => api.post('/auth/admin/update-credentials', data).then(res => res.data),
};

export const settingsService = {
  getSettings: () => api.get('/settings').then(res => res.data),
  updateSettings: (data) => api.put('/settings', data).then(res => res.data),
};

export const legalService = {
  getAdminPages: () => api.get('/legal/admin/all').then(res => res.data),
  createPage: (data) => api.post('/legal', data).then(res => res.data),
  updatePage: (id, data) => api.put(`/legal/${id}`, data).then(res => res.data),
  deletePage: (id) => api.delete(`/legal/${id}`).then(res => res.data),
};

export const productService = {
  getProducts: (params) => api.get('/products', { params }).then(res => res.data),
  getAdminProducts: () => api.get('/products/admin/all').then(res => res.data),
  createProduct: (data) => api.post('/products', data).then(res => res.data),
  updateProduct: (id, data) => api.put(`/products/${id}`, data).then(res => res.data),
  deleteProduct: (id) => api.delete(`/products/${id}`).then(res => res.data),
};

export const bannerService = {
  getBanners: () => api.get('/banners').then(res => res.data),
  getAllBanners: () => api.get('/banners/all').catch(() => api.get('/banners')).then(res => res.data),
  createBanner: (data) => api.post('/banners', data).then(res => res.data),
  updateBanner: (id, data) => api.put(`/banners/${id}`, data).then(res => res.data),
  deleteBanner: (id) => api.delete(`/banners/${id}`).then(res => res.data),
};

export const orderService = {
  getAllOrders: () => api.get('/orders').then(res => res.data),
  getOrderById: (id) => api.get(`/orders/${id}`).then(res => res.data),
  updateStatus: (id, statusData) => api.patch(`/orders/${id}/status`, statusData).then(res => res.data),
  markViewed: (id) => api.patch(`/orders/${id}/view`).then(res => res.data),
  markAllViewed: () => api.post('/orders/mark-all-viewed').then(res => res.data),
};

export const couponService = {
  getCoupons: () => api.get('/coupons').then(res => res.data),
  createCoupon: (data) => api.post('/coupons', data).then(res => res.data),
  updateCoupon: (id, data) => api.put(`/coupons/${id}`, data).then(res => res.data),
  deleteCoupon: (id) => api.delete(`/coupons/${id}`).then(res => res.data),
};

export const offerService = {
  getOffers: () => api.get('/offers').then(res => res.data),
  createOffer: (data) => api.post('/offers', data).then(res => res.data),
  updateOffer: (id, data) => api.put(`/offers/${id}`, data).then(res => res.data),
  deleteOffer: (id) => api.delete(`/offers/${id}`).then(res => res.data),
};

export const categoryService = {
  getCategories: () => api.get('/categories').then(res => res.data),
  createCategory: (data) => api.post('/categories', data).then(res => res.data),
  updateCategory: (id, data) => api.put(`/categories/${id}`, data).then(res => res.data),
  deleteCategory: (id) => api.delete(`/categories/${id}`).then(res => res.data),
};

export const occasionService = {
  getOccasions: () => api.get('/occasions').then(res => res.data),
  getAllOccasions: () => api.get('/occasions/all').catch(() => api.get('/occasions')).then(res => res.data),
  createOccasion: (data) => api.post('/occasions', data).then(res => res.data),
  updateOccasion: (id, data) => api.put(`/occasions/${id}`, data).then(res => res.data),
  deleteOccasion: (id) => api.delete(`/occasions/${id}`).then(res => res.data),
};

export const settingService = settingsService;

export const reviewService = {
  getReviews: () => api.get('/reviews').then(res => res.data),
  getAllReviews: () => api.get('/reviews/all').catch(() => api.get('/reviews')).then(res => res.data),
  createReview: (data) => api.post('/reviews', data).then(res => res.data),
  updateReview: (id, data) => api.put(`/reviews/${id}`, data).then(res => res.data),
  deleteReview: (id) => api.delete(`/reviews/${id}`).then(res => res.data),
};

export const aiService = {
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

export const subscriberService = {
  getSubscribers: (params) => api.get('/subscribers', { params }).then(res => res.data),
  addSubscriber: (data) => api.post('/subscribers', data).then(res => res.data),
  deleteSubscriber: (id) => api.delete(`/subscribers/${id}`).then(res => res.data),
  markViewed: (id) => api.patch(`/subscribers/${id}/view`).then(res => res.data),
  markAllViewed: () => api.post('/subscribers/mark-all-viewed').then(res => res.data),
};

export const blogService = {
  getAllBlogs: () => api.get('/blogs/all').then(res => res.data),
  createBlog: (data) => api.post('/blogs', data).then(res => res.data),
  updateBlog: (id, data) => api.put(`/blogs/${id}`, data).then(res => res.data),
  deleteBlog: (id) => api.delete(`/blogs/${id}`).then(res => res.data),
};

export const ticketService = {
  getAll: (params) => api.get('/tickets', { params }).then(res => res.data),
  reply: (id, data) => api.post(`/tickets/${id}/reply`, data).then(res => res.data),
  updateStatus: (id, data) => api.patch(`/tickets/${id}/status`, data).then(res => res.data),
  remove: (id) => api.delete(`/tickets/${id}`).then(res => res.data),
  markViewed: (id) => api.patch(`/tickets/${id}/view`).then(res => res.data),
  markAllViewed: () => api.post('/tickets/mark-all-viewed').then(res => res.data),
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

export const adminBadgeService = {
  getBadges: () => api.get('/auth/admin/sidebar-badges').then((res) => res.data?.badges || {}),
};


export const gullakService = {
  getOverview: () => api.get('/gullak/admin/overview').then((res) => res.data),
  getPlans: (params) => api.get('/gullak/admin/plans', { params }).then((res) => res.data),
  getPlanById: (id) => api.get(`/gullak/admin/plans/${id}`).then((res) => res.data),
  markAllViewed: () => api.post('/gullak/admin/plans/mark-all-viewed').then((res) => res.data),
  verifyKyc: (id, data) => api.patch(`/gullak/admin/plans/${id}/kyc`, data).then((res) => res.data),
  updateDueDate: (id, data) => api.patch(`/gullak/admin/plans/${id}/due-date`, data).then((res) => res.data),
  recordPayment: (id, data) => api.post(`/gullak/admin/plans/${id}/record-payment`, data).then((res) => res.data),
  sendReminder: (id) => api.post(`/gullak/admin/plans/${id}/remind`).then((res) => res.data),
  cancelPlan: (id, data) => api.post(`/gullak/admin/plans/${id}/cancel`, data).then((res) => res.data),
  deletePlan: (id, reason) => api.delete(`/gullak/admin/plans/${id}`, { data: { reason } }).then((res) => res.data),
  getTraces: () => api.get('/gullak/admin/traces').then((res) => res.data),
  permanentDeleteTrace: (id) => api.delete(`/gullak/admin/traces/${id}`).then((res) => res.data),
  getConfig: () => api.get('/gullak/config').then((res) => res.data),
  updateConfig: (data) => api.put('/gullak/admin/config', data).then((res) => res.data),
  triggerCronSweep: (manual = true) =>
    api.get('/gullak/cron/tick', { params: { manual: manual ? '1' : '0' } }).then((res) => res.data),
};
