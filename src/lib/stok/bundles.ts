import { supabaseServer } from "@/lib/supabase/server";
import type { BundleRecipe, BundleRecipeItem } from "./types";

export interface BundleRecipeWithItems extends BundleRecipe {
  items: (BundleRecipeItem & { product_sku: string; product_name: string })[];
}

export async function listBundleRecipes(): Promise<BundleRecipeWithItems[]> {
  const sb = supabaseServer();
  const { data: recipes, error } = await sb
    .from("bundle_recipes")
    .select("*")
    .order("bundle_sku");
  if (error) throw error;

  const { data: items, error: itemsError } = await sb
    .from("bundle_recipe_items")
    .select("*, products(sku, name)");
  if (itemsError) throw itemsError;

  return recipes.map((recipe) => ({
    ...recipe,
    items: items
      .filter((item) => item.recipe_id === recipe.id)
      .map((item) => ({
        id: item.id,
        recipe_id: item.recipe_id,
        product_id: item.product_id,
        qty_per_bundle: item.qty_per_bundle,
        product_sku: item.products.sku,
        product_name: item.products.name,
      })),
  }));
}

export async function createBundleRecipe(
  bundleSku: string,
  label: string | null,
  items: { productId: string; qtyPerBundle: number }[]
): Promise<string> {
  if (items.length === 0) {
    throw new Error("Bundle harus punya minimal 1 komponen produk");
  }
  const sb = supabaseServer();
  const { data: recipe, error } = await sb
    .from("bundle_recipes")
    .insert({ bundle_sku: bundleSku, label })
    .select()
    .single();
  if (error) throw error;

  const { error: itemsError } = await sb.from("bundle_recipe_items").insert(
    items.map((item) => ({
      recipe_id: recipe.id,
      product_id: item.productId,
      qty_per_bundle: item.qtyPerBundle,
    }))
  );
  if (itemsError) throw itemsError;

  return recipe.id;
}
