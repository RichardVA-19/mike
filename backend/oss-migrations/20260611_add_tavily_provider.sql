-- Add 'tavily' to the allowed user_api_keys providers so users can store a
-- Tavily API key for the web_search / web_read tools.

alter table public.user_api_keys
  drop constraint if exists user_api_keys_provider_check;

alter table public.user_api_keys
  add constraint user_api_keys_provider_check
  check (provider in ('claude', 'gemini', 'openai', 'openrouter', 'courtlistener', 'tavily'));
