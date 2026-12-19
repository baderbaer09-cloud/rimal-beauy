const SUPABASE_URL = "https://hugwnmhlajdmeqrkfims.supabase.co";

const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh1Z3dubWhsYWpkbWVxcmtmaW1zIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyODAyODQsImV4cCI6MjExMjg1NjI4NH0.rdgUc_0YYClomZ5tZLiEbZFqr_1Gxmem2v3ngpzwatg";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);
window.supabaseClient = supabaseClient;