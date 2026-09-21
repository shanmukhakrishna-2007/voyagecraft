import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:8080",
  headers: {
    "Content-Type": "application/json",
  },
});


/*
 * Automatically attach JWT to every request
 * after the user logs in.
 */
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(
      "voyagecraft_token"
    );

    if (token) {
      config.headers.Authorization =
        `Bearer ${token}`;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);


/*
 * Handle expired/invalid authentication.
 */
api.interceptors.response.use(
  (response) => response,

  (error) => {
    if (error.response?.status === 401) {

      localStorage.removeItem(
        "voyagecraft_token"
      );

      localStorage.removeItem(
        "voyagecraft_user"
      );

      /*
       * Do not redirect blindly from every page.
       * Login/Register can handle their own errors.
       */
    }

    return Promise.reject(error);
  }
);

export default api;