import { validateRecipe, type RecipeDraft } from '@oevbody/core/recipes/draft';
import { asc, eq } from 'drizzle-orm';

import { userDb } from '@/db/user/client';
import { recipe, recipeItem } from '@/db/user/schema';


export type RecipeRow = typeof recipe.$inferSelect;
export type RecipeItemRow = typeof recipeItem.$inferSelect;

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
