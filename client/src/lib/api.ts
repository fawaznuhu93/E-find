export type Category = {
  id: number;
  name: string;
  other_products_link: string | null;
  clicks: number;
  product_count: number;
  created_at: string;
};

export type Product = {
  id: number;
  category_id: number;
  name: string;
  image_url: string;
  product_link: string;
  clicks: number;
  created_at: string;
};

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "";

export function apiUrl(path: string) {
  return `${API_BASE}${path}`;
}

export function resolveImageUrl(url: string) {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) {
    return url;
  }
  return apiUrl(url);
}

export function getToken() {
  return localStorage.getItem("efind_admin_token") ?? "";
}

export function setToken(token: string) {
  if (token) localStorage.setItem("efind_admin_token", token);
  else localStorage.removeItem("efind_admin_token");
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(apiUrl(path), { ...options, headers });
  if (!res.ok) {
    let msg = "Request failed";
    try {
      const data = await res.json();
      msg = data.detail || msg;
    } catch {}
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const api = {
  // Auth
  login: (username: string, password: string) =>
    request<{ access_token: string; username: string }>("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),

  // Public
  getCategories: () => request<Category[]>("/api/categories"),
  getCategoryProducts: (categoryId: number) =>
    request<Product[]>(`/api/categories/${categoryId}/products`),
  getAllProducts: () => request<Product[]>("/api/products"),

  // Admin - Categories
  createCategory: (name: string, other_products_link?: string | null) =>
    request<Category>("/api/admin/categories", {
      method: "POST",
      body: JSON.stringify({ name, other_products_link: other_products_link || null }),
    }),

  updateCategory: (
    id: number,
    payload: { name?: string; other_products_link?: string | null }
  ) =>
    request<Category>(`/api/admin/categories/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deleteCategory: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/categories/${id}`, {
      method: "DELETE",
    }),

  // Admin - Products
  createProduct: (
    categoryId: number,
    payload: { name: string; image_url: string; product_link: string }
  ) =>
    request<Product>(`/api/admin/categories/${categoryId}/products`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateProduct: (
    id: number,
    payload: { name?: string; image_url?: string; product_link?: string }
  ) =>
    request<Product>(`/api/admin/products/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deleteProduct: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/products/${id}`, {
      method: "DELETE",
    }),

  // Admin - Upload
  uploadImage: async (file: File): Promise<{ image_url: string }> => {
    const formData = new FormData();
    formData.append("file", file);
    return request<{ image_url: string }>("/api/admin/upload", {
      method: "POST",
      body: formData,
    });
  },
};