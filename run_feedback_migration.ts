import { supabase } from './src/integrations/supabase/client';
import fs from 'fs';
import path from 'path';

async function applyMigration() {
    const sqlFile = path.join(process.cwd(), 'supabase/migrations/20260219_add_feedback_location_columns.sql');
    const sql = fs.readFileSync(sqlFile, 'utf8');

    console.log('Applying migration...');
    const { error } = await (supabase as any).rpc('execute_sql', { sql_query: sql });

    if (error) {
        console.error('Failed to apply migration:', error);
        process.exit(1);
    }

    console.log('Migration applied successfully!');
    process.exit(0);
}

applyMigration();
