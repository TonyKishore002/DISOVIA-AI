import { getTableName, sql, type Column } from "drizzle-orm";
/**
 * A column with its table name, for use inside a subquery written with sql``.
 * Drizzle leaves the table name out of selected fields when a query has one table, so a plain column in a
 * correlated subquery would point at the inner table and give a wrong answer without any error.
 */
export const ref = (c: Column) => sql`${sql.identifier(getTableName(c.table))}.${sql.identifier(c.name)}`;
