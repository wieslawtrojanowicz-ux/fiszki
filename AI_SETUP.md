# Fiszki 6.22 – konfiguracja AI
1. W Supabase → SQL Editor uruchom plik [ai_quota.sql](supabase/ai_quota.sql). Tworzy wyłącznie licznik zapytań, nie zmienia ocen.
2. W Authentication → Users skopiuj UID swojego konta aplikacji.
3. Edge Functions → Secrets dodaj FISZKI_AI_USER_ID (UID), OPENAI_API_KEY i OPENAI_MODEL, GEMINI_API_KEY i GEMINI_MODEL. Możesz skonfigurować tylko jednego dostawcę. Wartości modeli muszą być identyfikatorami modeli dostępnych na Twoich kontach API. Nie publikuj kluczy i nie wklejaj ich do czatu.
4. Edge Functions → Deploy a new function → Via Editor. Nazwij funkcję fiszki-ai. Wklej cały [index.ts](supabase/functions/fiszki-ai/index.ts). Wdróż. Jeśli weryfikacja JWT bramy odrzuca poprawne tokeny użytkownika, wyłącz ją wyłącznie dla tej funkcji: kod sprawdza token w Supabase Auth oraz UID przed jakimkolwiek użyciem płatnego API. Nie wyłączaj uwierzytelniania innych funkcji.
5. Otwórz aplikację, zaloguj się jak do synchronizacji, rozwiń Ustawienia AI, kliknij Sprawdź konfigurację (bez płatnego zapytania). Następnie sprawdź każdy model osobno. Limit 60 wywołań dostawców na dzień UTC i 10 na minutę; oba modele liczą się jako dwa. Limity nie zastępują limitów kosztów u dostawców.
6. Historia jest opcjonalna i lokalna. Tekst hasła i zaznaczony kontekst są wysyłane do wybranych dostawców; słowniki nie są przesyłane. Nie używaj dla poufnych dokumentów bez odpowiedniej podstawy.
Dokumentacja: https://supabase.com/docs/guides/functions/quickstart-dashboard oraz https://supabase.com/docs/guides/functions/secrets .
