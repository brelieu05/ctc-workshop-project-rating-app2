// Generate and store a unique user ID in localStorage
export const getUserId = () => {
  const STORAGE_KEY = 'project_rating_user_id';
  let userId = localStorage.getItem(STORAGE_KEY);
  
  if (!userId) {
    // Generate a unique ID
    userId = 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem(STORAGE_KEY, userId);
  }
  
  return userId;
};

