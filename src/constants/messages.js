export const MESSAGES = Object.freeze({
  // Response Status Labels
  STATUS_SUCCESS: 'success',
  STATUS_FAILED: 'failed',

  // Auth
  REGISTER_SUCCESS: 'User registered successfully.',
  LOGIN_SUCCESS: 'Login successfully.',
  LOGOUT_SUCCESS: 'Logged out successfully.',
  PASSWORD_WRONG: 'Incorrect password.',
  TOKEN_MISSING: 'Token missing.',
  TOKEN_EXPIRED: 'Token has expired. Please login again.',
  TOKEN_INVALID: 'Invalid token.',
  UNAUTHORIZED: 'Unauthorized access.',
  ACCESS_DENIED: 'Access denied.',

  // CRUD Operations
  CREATE_SUCCESS: 'Data created successfully.',
  CREATE_FAILED: 'Failed to create data.',
  RETRIEVE_SUCCESS: 'Data retrieved successfully.',
  RETRIEVE_FAILED: 'Failed to retrieve data.',
  UPDATE_SUCCESS: 'Data updated successfully.',
  UPDATE_FAILED: 'Failed to update data.',
  DELETE_SUCCESS: 'Data deleted successfully.',
  DELETE_FAILED: 'Failed to delete data.',

  // General & Errors
  NOT_FOUND: 'Data not found.',
  INVALID_INPUT: 'Invalid input data.',
  DUPLICATE_ENTRY: 'Duplicate entry.',
  SERVER_ERROR: 'Internal server error.',
});