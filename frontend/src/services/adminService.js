import { axiosInstance } from '../app/admin/store/adminStore';

const adminService = {
  getDashboardStats: async () => {
    const response = await axiosInstance.get('/admin/dashboard-stats');
    return response.data;
  },

  getUsers: async (params) => {
    const response = await axiosInstance.get('/admin/users', { params });
    return response.data;
  },

  getPartners: async (params) => {
    const response = await axiosInstance.get('/admin/partners', { params });
    return response.data;
  },

  getHotels: async (params) => {
    const response = await axiosInstance.get('/admin/hotels', { params });
    return response.data;
  },

  getPropertyRequests: async () => {
    const response = await axiosInstance.get('/admin/property-requests');
    return response.data;
  },

  getBookings: async (params) => {
    const response = await axiosInstance.get('/admin/bookings', { params });
    return response.data;
  },

  updateHotelStatus: async (hotelId, status) => {
    const response = await axiosInstance.put('/admin/update-hotel-status', { hotelId, status });
    return response.data;
  },

  getReviews: async (params) => {
    const response = await axiosInstance.get('/admin/reviews', { params });
    return response.data;
  },

  updateReviewStatus: async (reviewId, status) => {
    const response = await axiosInstance.put('/admin/update-review-status', { reviewId, status });
    return response.data;
  },

  deleteReview: async (reviewId) => {
    const response = await axiosInstance.delete('/admin/delete-review', { data: { reviewId } });
    return response.data;
  },

  updateUserStatus: async (userId, isBlocked) => {
    const response = await axiosInstance.put('/admin/update-user-status', { userId, isBlocked });
    return response.data;
  },

  updatePartnerStatus: async (userId, isBlocked) => {
    const response = await axiosInstance.put('/admin/update-partner-status', { userId, isBlocked });
    return response.data;
  },
  updatePartnerApproval: async (userId, status) => {
    const response = await axiosInstance.put('/admin/update-partner-approval', { userId, status });
    return response.data;
  },

  updatePartnerTopRated: async (userId, isTopRated) => {
    const response = await axiosInstance.put('/admin/update-partner-top-rated', { userId, isTopRated });
    return response.data;
  },

  deleteUser: async (userId) => {
    const response = await axiosInstance.delete('/admin/delete-user', { data: { userId } });
    return response.data;
  },

  deletePartner: async (userId) => {
    const response = await axiosInstance.delete('/admin/delete-partner', { data: { userId } });
    return response.data;
  },

  updateHotel: async (hotelId, updates) => {
    const response = await axiosInstance.put(`/admin/update-hotel/${hotelId}`, updates);
    return response.data;
  },

  deleteHotel: async (hotelId) => {
    const response = await axiosInstance.delete('/admin/delete-hotel', { data: { hotelId } });
    return response.data;
  },

  updateBookingStatus: async (bookingId, status) => {
    const response = await axiosInstance.put('/admin/update-booking-status', { bookingId, status });
    return response.data;
  },

  verifyPropertyDocuments: async (propertyId, action, adminRemark) => {
    const response = await axiosInstance.put('/admin/verify-documents', { propertyId, action, adminRemark });
    return response.data;
  },

  getUserDetails: async (userId) => {
    const response = await axiosInstance.get(`/admin/user-details/${userId}`);
    return response.data;
  },

  getPartnerDetails: async (partnerId) => {
    const response = await axiosInstance.get(`/admin/partner-details/${partnerId}`);
    return response.data;
  },

  getHotelDetails: async (hotelId) => {
    const response = await axiosInstance.get(`/admin/hotel-details/${hotelId}`);
    return response.data;
  },

  getBookingDetails: async (bookingId) => {
    const response = await axiosInstance.get(`/admin/booking-details/${bookingId}`);
    return response.data;
  },

  getLegalPages: async (params) => {
    const response = await axiosInstance.get('/admin/legal-pages', { params });
    return response.data;
  },

  saveLegalPage: async (payload) => {
    const response = await axiosInstance.post('/admin/legal-pages', payload);
    return response.data;
  },

  getContactMessages: async (params) => {
    const response = await axiosInstance.get('/admin/contact-messages', { params });
    return response.data;
  },

  updateContactStatus: async (id, status) => {
    const response = await axiosInstance.put(`/admin/contact-messages/${id}/status`, { status });
    return response.data;
  },

  getPlatformSettings: async () => {
    const response = await axiosInstance.get('/admin/platform-settings');
    return response.data;
  },

  updatePlatformSettings: async (payload) => {
    const response = await axiosInstance.put('/admin/platform-settings', payload);
    return response.data;
  },

  getFeatureControls: async () => {
    const response = await axiosInstance.get('/admin/feature-controls');
    return response.data;
  },

  updateFeatureControls: async (payload) => {
    const response = await axiosInstance.put('/admin/feature-controls', payload);
    return response.data;
  },

  getReelDurationPayments: async (params = {}) => {
    const response = await axiosInstance.get('/admin/reel-duration-payments', { params });
    return response.data;
  },

  updateAdminProfile: async (payload) => {
    const response = await axiosInstance.put('/auth/admin/update-profile', payload);
    return response.data;
  },

  changeAdminPassword: async (payload) => {
    const response = await axiosInstance.put('/auth/admin/change-password', payload);
    return response.data;
  },

  updateFcmToken: async (fcmToken, platform = 'web') => {
    try {
      const response = await axiosInstance.put('/admin/fcm-token', { fcmToken, platform });
      return response.data;
    } catch (error) {
      console.warn('Admin FCM Token Update Failed:', error);
      return null;
    }
  },

  // Notification Methods
  getNotifications: async (page = 1, limit = 20) => {
    const response = await axiosInstance.get('/admin/notifications', { params: { page, limit } });
    return response.data;
  },

  sendNotification: async (payload) => {
    const response = await axiosInstance.post('/admin/notifications/send', payload);
    return response.data;
  },

  markAllNotificationsRead: async () => {
    const response = await axiosInstance.put('/admin/notifications/read-all');
    return response.data;
  },

  deleteNotifications: async (ids) => {
    const response = await axiosInstance.delete('/admin/notifications', { data: { ids } });
    return response.data;
  },

  // FAQ Management
  getAllFaqs: async (params) => {
    const response = await axiosInstance.get('/faqs/admin', { params });
    return response.data;
  },

  createFaq: async (payload) => {
    const response = await axiosInstance.post('/faqs', payload);
    return response.data;
  },

  updateFaq: async (id, payload) => {
    const response = await axiosInstance.put(`/faqs/${id}`, payload);
    return response.data;
  },

  deleteFaq: async (id) => {
    const response = await axiosInstance.delete(`/faqs/${id}`);
    return response.data;
  },

  getFinanceStats: async () => {
    const response = await axiosInstance.get('/admin/finance');
    return response.data;
  },

  // Hostel fee + subscription payments (unified)
  getPayments: async (params) => {
    const response = await axiosInstance.get('/admin/payments', { params });
    return response.data;
  },

  getPaymentSlip: async (type, id) => {
    const response = await axiosInstance.get(`/admin/payments/${type}/${encodeURIComponent(id)}/slip`);
    return response.data;
  },

  // Category Management
  getAllCategories: async (params) => {
    const response = await axiosInstance.get('/categories/all', { params });
    return response.data;
  },

  createCategory: async (data) => {
    const response = await axiosInstance.post('/categories', data);
    return response.data;
  },

  updateCategory: async (id, data) => {
    const response = await axiosInstance.put(`/categories/${id}`, data);
    return response.data;
  },

  deleteCategory: async (id) => {
    const response = await axiosInstance.delete(`/categories/${id}`);
    return response.data;
  },

  toggleCategoryActive: async (id) => {
    const response = await axiosInstance.patch(`/categories/${id}/toggle-active`);
    return response.data;
  },

  toggleCategoryPopular: async (id) => {
    const response = await axiosInstance.patch(`/categories/${id}/toggle-popular`);
    return response.data;
  },

  toggleCategoryFeatured: async (id) => {
    const response = await axiosInstance.patch(`/categories/${id}/toggle-featured`);
    return response.data;
  },

  reorderCategories: async (categories) => {
    const response = await axiosInstance.put('/categories/reorder', { categories });
    return response.data;
  },

  reorderPopularCategories: async (categories) => {
    const response = await axiosInstance.put('/categories/reorder-popular', { categories });
    return response.data;
  },

  reorderFeaturedCategories: async (categories) => {
    const response = await axiosInstance.put('/categories/reorder-featured', { categories });
    return response.data;
  },

  // Home page sections (Top Properties, Featured Categories heading)
  getHomeSettings: async () => {
    const response = await axiosInstance.get('/home/settings');
    return response.data;
  },

  updateHomeSettings: async (data) => {
    const response = await axiosInstance.put('/home/settings', data);
    return response.data;
  },

  // Banner Management
  getAllBanners: async (params) => {
    const response = await axiosInstance.get('/banners/all', { params });
    return response.data;
  },

  createBanner: async (data) => {
    const response = await axiosInstance.post('/banners', data);
    return response.data;
  },

  updateBanner: async (id, data) => {
    const response = await axiosInstance.put(`/banners/${id}`, data);
    return response.data;
  },

  deleteBanner: async (id) => {
    const response = await axiosInstance.delete(`/banners/${id}`);
    return response.data;
  },

  toggleBannerActive: async (id) => {
    const response = await axiosInstance.patch(`/banners/${id}/toggle-active`);
    return response.data;
  },

  reorderBanners: async (banners) => {
    const response = await axiosInstance.put('/banners/reorder', { banners });
    return response.data;
  },

  // Offer Management
  getAllOffers: async (params) => {
    const response = await axiosInstance.get('/offers/all', { params });
    return response.data;
  },

  createOffer: async (data) => {
    const response = await axiosInstance.post('/offers', data);
    return response.data;
  },

  updateOffer: async (id, data) => {
    const response = await axiosInstance.put(`/offers/${id}`, data);
    return response.data;
  },

  deleteOffer: async (id) => {
    const response = await axiosInstance.delete(`/offers/${id}`);
    return response.data;
  },

  toggleOfferActive: async (id) => {
    const response = await axiosInstance.patch(`/offers/${id}/toggle-active`);
    return response.data;
  },
  getReelAnalysis: async () => {
    const response = await axiosInstance.get('/admin/reel-analysis');
    return response.data;
  },

  getAdminReels: async (params = {}) => {
    const response = await axiosInstance.get('/admin/reels', { params });
    return response.data;
  },

  updateReelStatus: async (id, status) => {
    const response = await axiosInstance.patch(`/admin/reels/${id}/status`, { status });
    return response.data;
  },

  toggleFeatureReel: async (id) => {
    const response = await axiosInstance.patch(`/admin/reels/${id}/feature`);
    return response.data;
  },

  uploadImage: async (formData) => {
    const response = await axiosInstance.post('/admin/upload-image', formData);
    return response.data;
  },

  // News & Property Updates
  getAllNews: async (params = {}) => {
    const response = await axiosInstance.get('/news/admin/all', { params });
    return response.data;
  },

  createNews: async (formData) => {
    const response = await axiosInstance.post('/news', formData, {
      headers: formData instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : undefined
    });
    return response.data;
  },

  updateNews: async (id, formData) => {
    const response = await axiosInstance.put(`/news/${id}`, formData, {
      headers: formData instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : undefined
    });
    return response.data;
  },

  toggleNewsPublish: async (id) => {
    const response = await axiosInstance.patch(`/news/${id}/toggle-publish`);
    return response.data;
  },

  deleteNews: async (id) => {
    const response = await axiosInstance.delete(`/news/${id}`);
    return response.data;
  },

  getPublicNews: async (params = {}) => {
    const response = await axiosInstance.get('/news', { params });
    return response.data;
  }
};

export default adminService;
