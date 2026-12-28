import React, { useEffect, useState } from "react";
import { api, resolveImageUrl, setToken } from "../lib/api";
import type { Category, Product } from "../lib/api";
import BrandLogo from "./BrandLogo";

type Props = {
  onLogout: () => void;
  onExitToSite: () => void;
};

export default function AdminPortal({ onLogout, onExitToSite }: Props) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingCats, setLoadingCats] = useState(true);
  const [loadingProds, setLoadingProds] = useState(false);
  const [toast, setToast] = useState("");

  const [newCatName, setNewCatName] = useState("");
  const [newCatLink, setNewCatLink] = useState("");
  const [creatingCat, setCreatingCat] = useState(false);

  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [editCatName, setEditCatName] = useState("");
  const [editCatLink, setEditCatLink] = useState("");

  const [prodName, setProdName] = useState("");
  const [prodImageUrl, setProdImageUrl] = useState("");
  const [prodLink, setProdLink] = useState("");
  const [uploading, setUploading] = useState(false);
  const [addingProd, setAddingProd] = useState(false);

  const [editingProd, setEditingProd] = useState<Product | null>(null);
  const [editProdName, setEditProdName] = useState("");
  const [editProdImage, setEditProdImage] = useState("");
  const [editProdLink, setEditProdLink] = useState("");

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  }

  async function loadCategories() {
    setLoadingCats(true);
    try {
      const data = await api.getCategories();
      setCategories(data);
    } catch (e: any) {
      showToast(e.message || "Failed to load categories");
    } finally {
      setLoadingCats(false);
    }
  }

  async function loadProducts(categoryId: number) {
    setLoadingProds(true);
    try {
      const data = await api.getCategoryProducts(categoryId);
      setProducts(data);
    } catch (e: any) {
      showToast(e.message || "Failed to load products");
    } finally {
      setLoadingProds(false);
    }
  }

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    if (selectedCategoryId !== null) {
      loadProducts(selectedCategoryId);
    } else {
      setProducts([]);
    }
  }, [selectedCategoryId]);

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setCreatingCat(true);
    try {
      await api.createCategory(newCatName.trim(), newCatLink.trim() || null);
      setNewCatName("");
      setNewCatLink("");
      await loadCategories();
      showToast("Category created");
    } catch (e: any) {
      showToast(e.message || "Failed to create category");
    } finally {
      setCreatingCat(false);
    }
  }

  function openEditCategory(cat: Category) {
    setEditingCat(cat);
    setEditCatName(cat.name);
    setEditCatLink(cat.other_products_link || "");
  }

  async function handleUpdateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!editingCat) return;
    try {
      await api.updateCategory(editingCat.id, {
        name: editCatName.trim(),
        other_products_link: editCatLink.trim() || null,
      });
      setEditingCat(null);
      await loadCategories();
      showToast("Category updated");
    } catch (e: any) {
      showToast(e.message || "Update failed");
    }
  }

  async function handleDeleteCategory(cat: Category) {
    if (!confirm(`Delete category "${cat.name}" and all its products?`)) return;
    try {
      await api.deleteCategory(cat.id);
      if (selectedCategoryId === cat.id) setSelectedCategoryId(null);
      await loadCategories();
      showToast("Category deleted");
    } catch (e: any) {
      showToast(e.message || "Delete failed");
    }
  }

  async function handleFileUpload(file: File): Promise<string> {
    setUploading(true);
    try {
      const res = await api.uploadImage(file);
      return resolveImageUrl(res.image_url);
    } finally {
      setUploading(false);
    }
  }

  async function handleAddProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCategoryId) return;
    if (!prodName.trim() || !prodImageUrl.trim() || !prodLink.trim()) {
      showToast("Please fill product name, image, and link");
      return;
    }
    setAddingProd(true);
    try {
      await api.createProduct(selectedCategoryId, {
        name: prodName.trim(),
        image_url: prodImageUrl.trim(),
        product_link: prodLink.trim(),
      });
      setProdName("");
      setProdImageUrl("");
      setProdLink("");
      await loadProducts(selectedCategoryId);
      await loadCategories();
      showToast("Product added");
    } catch (e: any) {
      showToast(e.message || "Failed to add product");
    } finally {
      setAddingProd(false);
    }
  }

  function openEditProduct(p: Product) {
    setEditingProd(p);
    setEditProdName(p.name);
    setEditProdImage(p.image_url);
    setEditProdLink(p.product_link);
  }

  async function handleUpdateProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!editingProd) return;
    try {
      await api.updateProduct(editingProd.id, {
        name: editProdName.trim(),
        image_url: editProdImage.trim(),
        product_link: editProdLink.trim(),
      });
      setEditingProd(null);
      if (selectedCategoryId) await loadProducts(selectedCategoryId);
      showToast("Product updated");
    } catch (e: any) {
      showToast(e.message || "Failed to update product");
    }
  }

  async function handleDeleteProduct(p: Product) {
    if (!confirm(`Delete product "${p.name}"?`)) return;
    try {
      await api.deleteProduct(p.id);
      if (selectedCategoryId) await loadProducts(selectedCategoryId);
      await loadCategories();
      showToast("Product deleted");
    } catch (e: any) {
      showToast(e.message || "Failed to delete product");
    }
  }

  const selectedCategory = categories.find((c) => c.id === selectedCategoryId) || null;

  return (
    <div className="min-h-screen bg-slate-100 pb-20">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-[#061A40] text-white shadow">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" showWordmark={false} onClick={onExitToSite} />
            <div>
              <p className="text-sm font-black tracking-wide">E-Find Dev Portal</p>
              <p className="text-[11px] text-blue-200">Logged in as Fawaz</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onExitToSite}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20"
            >
              View Site
            </button>
            <button
              onClick={() => {
                setToken("");
                onLogout();
              }}
              className="rounded-lg bg-red-500/90 px-3 py-1.5 text-xs font-semibold hover:bg-red-600"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-[#061A40] px-4 py-2.5 text-sm font-medium text-white shadow-xl">
          {toast}
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 py-6">
        {!selectedCategoryId ? (
          <>
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-black text-[#061A40]">Create New Category</h2>
              <p className="mt-1 text-sm text-slate-500">
                Add a category name and optionally add a "View other products available" link.
              </p>
              <form onSubmit={handleCreateCategory} className="mt-4 grid gap-3 sm:grid-cols-3">
                <input
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Category name (e.g. Home & Living)"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-[#0A6CFF] focus:bg-white"
                />
                <input
                  value={newCatLink}
                  onChange={(e) => setNewCatLink(e.target.value)}
                  placeholder="Optional: other products link (https://jmia.io/...)"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-[#0A6CFF] focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={creatingCat}
                  className="rounded-xl bg-[#0A6CFF] px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {creatingCat ? "Creating..." : "+ Add Category"}
                </button>
              </form>
            </section>

            <section className="mt-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-black text-[#061A40]">
                  Categories ({categories.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Click a category name to edit · Click "Manage Products" to add products
                </p>
              </div>

              {loadingCats ? (
                <p className="mt-4 text-sm text-slate-500">Loading categories...</p>
              ) : (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {categories.map((cat) => (
                    <div
                      key={cat.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <button
                          onClick={() => openEditCategory(cat)}
                          className="text-left group"
                          title="Click to edit category name & link"
                        >
                          <h3 className="text-base font-black text-[#061A40] group-hover:text-[#0A6CFF] underline-offset-2 group-hover:underline">
                            {cat.name}
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            {cat.product_count} product{cat.product_count === 1 ? "" : "s"} ·{" "}
                            {cat.clicks} clicks
                          </p>
                        </button>

                        <button
                          onClick={() => handleDeleteCategory(cat)}
                          className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-bold text-red-600 hover:bg-red-100"
                        >
                          Delete
                        </button>
                      </div>

                      <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600 break-all">
                        {cat.other_products_link ? (
                          <>
                            <span className="font-bold text-emerald-700">Other products link: </span>
                            {cat.other_products_link}
                          </>
                        ) : (
                          <span className="italic text-slate-400">
                            No "View other products available" link set
                          </span>
                        )}
                      </div>

                      <div className="mt-4 flex items-center gap-2">
                        <button
                          onClick={() => setSelectedCategoryId(cat.id)}
                          className="flex-1 rounded-xl bg-[#061A40] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#0B2A6B]"
                        >
                          Manage Products
                        </button>
                        <button
                          onClick={() => openEditCategory(cat)}
                          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : (
          <>
            <button
              onClick={() => setSelectedCategoryId(null)}
              className="mb-4 inline-flex items-center gap-1.5 text-sm font-bold text-[#0A6CFF] hover:underline"
            >
              ← Back to all categories
            </button>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <button
                    onClick={() => selectedCategory && openEditCategory(selectedCategory)}
                    className="text-left group"
                    title="Click to edit category name"
                  >
                    <h2 className="text-xl font-black text-[#061A40] group-hover:text-[#0A6CFF] group-hover:underline">
                      {selectedCategory?.name}
                    </h2>
                  </button>
                  <p className="mt-1 text-sm text-slate-500 break-all">
                    {selectedCategory?.other_products_link
                      ? `Other products button → ${selectedCategory.other_products_link}`
                      : "No other-products button link set"}
                  </p>
                </div>
                <button
                  onClick={() => selectedCategory && openEditCategory(selectedCategory)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Edit Category
                </button>
              </div>

              <form onSubmit={handleAddProduct} className="mt-6 grid gap-4 rounded-2xl bg-slate-50 p-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    Product Name
                  </label>
                  <input
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    placeholder="e.g. 2-in-1 Blender & Grinder"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0A6CFF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    Product Link (Affiliate URL)
                  </label>
                  <input
                    value={prodLink}
                    onChange={(e) => setProdLink(e.target.value)}
                    placeholder="https://jmia.io/..."
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0A6CFF]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    Product Image (Upload File OR Paste Image URL)
                  </label>
                  <div className="mt-1.5 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const url = await handleFileUpload(file);
                          setProdImageUrl(url);
                          showToast("Image uploaded");
                        } catch (err: any) {
                          showToast(err.message || "Upload failed");
                        }
                      }}
                      className="block w-full text-sm text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-[#061A40] file:px-3 file:py-2 file:text-xs file:font-bold file:text-white hover:file:bg-[#0B2A6B]"
                    />
                    <span className="text-xs text-slate-400">OR</span>
                    <input
                      value={prodImageUrl}
                      onChange={(e) => setProdImageUrl(e.target.value)}
                      placeholder="https://... or /uploads/..."
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0A6CFF]"
                    />
                  </div>
                  {prodImageUrl && (
                    <img
                      src={resolveImageUrl(prodImageUrl)}
                      alt="Preview"
                      className="mt-3 h-24 w-24 rounded-xl object-cover border border-slate-200"
                    />
                  )}
                </div>

                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={addingProd || uploading}
                    className="rounded-xl bg-[#0A6CFF] px-6 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {addingProd ? "Adding..." : "+ Add Product to Category"}
                  </button>
                </div>
              </form>
            </div>

            <section className="mt-6">
              <h3 className="text-base font-black text-[#061A40]">
                Products in "{selectedCategory?.name}" ({products.length})
              </h3>

              {loadingProds ? (
                <p className="mt-3 text-sm text-slate-500">Loading products...</p>
              ) : products.length === 0 ? (
                <div className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                  No individual products yet. Use the form above to add your first product.
                </div>
              ) : (
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {products.map((p) => (
                    <div
                      key={p.id}
                      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                    >
                      <img
                        src={resolveImageUrl(p.image_url)}
                        alt={p.name}
                        className="h-40 w-full object-cover bg-slate-100"
                      />
                      <div className="p-4">
                        <button
                          onClick={() => openEditProduct(p)}
                          className="text-left group"
                          title="Click to edit product"
                        >
                          <h4 className="font-bold text-[#061A40] group-hover:text-[#0A6CFF] group-hover:underline">
                            {p.name}
                          </h4>
                        </button>
                        <p className="mt-1 truncate text-xs text-slate-400">{p.product_link}</p>
                        <p className="mt-1 text-xs text-slate-500">{p.clicks} clicks</p>

                        <div className="mt-3 flex gap-2">
                          <button
                            onClick={() => openEditProduct(p)}
                            className="flex-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(p)}
                            className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-100"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {editingCat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleUpdateCategory}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="text-lg font-black text-[#061A40]">Edit Category</h3>
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500">
                  Category Name
                </label>
                <input
                  value={editCatName}
                  onChange={(e) => setEditCatName(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0A6CFF]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500">
                  Other Products Link (optional)
                </label>
                <input
                  value={editCatLink}
                  onChange={(e) => setEditCatLink(e.target.value)}
                  placeholder="Leave empty to hide 'View other products available' button"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0A6CFF]"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCat(null)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#0A6CFF] px-5 py-2 text-sm font-bold text-white hover:bg-blue-700"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {editingProd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleUpdateProduct}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="text-lg font-black text-[#061A40]">Edit Product</h3>
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500">
                  Product Name
                </label>
                <input
                  value={editProdName}
                  onChange={(e) => setEditProdName(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0A6CFF]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500">
                  Image URL
                </label>
                <input
                  value={editProdImage}
                  onChange={(e) => setEditProdImage(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0A6CFF]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500">
                  Product Affiliate Link
                </label>
                <input
                  value={editProdLink}
                  onChange={(e) => setEditProdLink(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0A6CFF]"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingProd(null)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#0A6CFF] px-5 py-2 text-sm font-bold text-white hover:bg-blue-700"
              >
                Save Product
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}