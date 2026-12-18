import { asc, eq } from 'drizzle-orm';

import { userDb } from '@/db/user/client';
import { recipe, recipeItem } from '@/db/user/schema';

export interface RecipeDraft {
  name: string;
  /** Finished dish weight in grams. */
  totalGrams: number;
  servings: number;
  items: { foodKey: string; grams: number }[];
}

export type RecipeRow = typeof recipe.$inferSelect;
export type RecipeItemRow = typeof recipeItem.$inferSelect;

/** Problems that stop a draft from being saved, in display order. Empty when valid. */
export function validateRecipe(d: RecipeDraft): string[] {
  const errors: string[] = [];
  if (!d.name.trim()) errors.push('Give the recipe a name.');
  if (d.items.length === 0) errors.push('Add at least one ingredient.');
  if (d.items.some((i) => !Number.isFinite(i.grams) || i.grams <= 0)) errors.push('Every ingredient needs an amount above 0 g.');
  if (!Number.isFinite(d.totalGrams) || d.totalGrams <= 0) errors.push('Finished weight must be above 0 g.');
  if (!Number.isFinite(d.servings) || d.servings <= 0) errors.push('Servings must be above 0.');
  return errors;
}

export async function getRecipe(id: number): Promise<{ recipe: RecipeRow; items: RecipeItemRow[] } | null> {
  const [row] = await userDb.select().from(recipe).where(eq(recipe.id, id));
  if (!row) return null;
  const items = await userDb.select().from(recipeItem).where(eq(recipeItem.recipeId, id)).orderBy(asc(recipeItem.id));
  return { recipe: row, items };
}

/** Creates a recipe, or replaces an existing one's fields and ingredients. Returns its id. */
export async function saveRecipe(draft: RecipeDraft, id?: number): Promise<number> {
  const errors = validateRecipe(draft);
  if (errors.length) throw new Error(errors[0]);
  const fields = { name: draft.name.trim(), totalGrams: draft.totalGrams, servings: draft.servings };
  return userDb.transaction(async (tx) => {
    let recipeId = id;
    if (recipeId == null) {
      const [row] = await tx.insert(recipe).values(fields).returning({ id: recipe.id });
      recipeId = row.id;
    } else {
      await tx.update(recipe).set(fields).where(eq(recipe.id, recipeId));
      await tx.delete(recipeItem).where(eq(recipeItem.recipeId, recipeId));
    }
    await tx.insert(recipeItem).values(draft.items.map((i) => ({ recipeId: recipeId!, foodKey: i.foodKey, grams: i.grams })));
    return recipeId;
  });
}

/** Deletes a recipe and its ingredients. Past meal log rows keep their snapshot (recipe_id is set to null). */
export async function deleteRecipe(id: number): Promise<void> {
  await userDb.delete(recipe).where(eq(recipe.id, id));
}
