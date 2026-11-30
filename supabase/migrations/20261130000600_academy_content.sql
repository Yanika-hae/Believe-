-- Contenus de départ de l’Académie et de la Bibliothèque (généré par scripts/gen-academy-sql.mjs depuis src/content/academy.json : ne pas modifier à la main).
-- ON CONFLICT DO NOTHING : rejouable, et les contenus modifiés ensuite depuis le Back-Office ne sont jamais écrasés.

INSERT INTO public.elegance_lessons (id, category, title, content, daily_order, is_premium) VALUES ('fa2dfa34-304d-564d-bbd5-6cfd5e7d936c', 'bienseance', 'Saluer avec élégance', 'Un salut réussi tient en trois gestes : regarder la personne, sourire, dire son prénom.
• Levez-vous pour saluer quelqu’un qui arrive, si vous êtes assise.
• Une poignée de main brève et franche, ni molle ni écrasante.
• Répétez le prénom entendu : « Ravie de vous rencontrer, Claire. » Vous le retiendrez mieux.
À retenir : la politesse est une attention, pas une performance.', 1, false) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.elegance_lessons (id, category, title, content, daily_order, is_premium) VALUES ('9b371a8f-927c-5b79-b29d-f0c7cd41649a', 'art_table', 'Dresser une table simple et soignée', 'Une belle table n’exige pas de vaisselle précieuse, seulement de l’ordre.
• Les fourchettes à gauche, les couteaux à droite, lame tournée vers l’assiette.
• Les verres en haut à droite, du plus grand au plus petit.
• La serviette pliée à gauche ou posée sur l’assiette.
À retenir : on utilise les couverts de l’extérieur vers l’intérieur, au fil des plats.', 2, false) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.elegance_lessons (id, category, title, content, daily_order, is_premium) VALUES ('c6307c4c-fa15-573d-ac9d-82af5a9f50b8', 'vestimentaire', 'La règle des trois couleurs', 'Une tenue harmonieuse se limite souvent à trois couleurs.
• Une couleur de base neutre (marine, beige, gris, noir).
• Une couleur secondaire qui l’accompagne.
• Une touche d’accent, en petite surface : un foulard, un sac, un bijou.
À retenir : les matières et les coupes comptent autant que les couleurs.', 3, false) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.elegance_lessons (id, category, title, content, daily_order, is_premium) VALUES ('4e062e40-8708-59be-b1cc-9135281ad6c2', 'soin_corps', 'Une routine du soir en cinq minutes', 'Le soir, la peau se répare : une routine courte et régulière suffit.
• Démaquiller et nettoyer doucement, sans frotter.
• Hydrater avec un soin adapté à votre peau.
• Poser le téléphone un peu avant de dormir : le sommeil est le premier soin.
À retenir : la régularité compte plus que le nombre de produits.', 4, false) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.elegance_lessons (id, category, title, content, daily_order, is_premium) VALUES ('90c3da9a-5e03-5a8f-80ab-543667e1765e', 'bienseance', 'L’art de la conversation : écouter d’abord', 'Une conversation élégante commence par l’écoute.
• Posez des questions ouvertes : « Qu’est-ce qui vous a amenée ici ? »
• Laissez l’autre finir ses phrases, même si vous avez hâte de répondre.
• Évitez de parler de vous plus que de l’autre.
À retenir : on se souvient de qui nous a écoutés.', 5, false) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.elegance_lessons (id, category, title, content, daily_order, is_premium) VALUES ('8a98e539-c7ab-55b6-ac83-9bd19666e363', 'art_table', 'Tenir ses couverts et poser sa serviette', 'Les gestes à table se remarquent sans qu’on y pense.
• Pendant une pause, posez les couverts croisés sur l’assiette ; à la fin, parallèles.
• Portez la fourchette à la bouche, et non la bouche vers l’assiette.
• En quittant la table, laissez la serviette dépliée à gauche de l’assiette.
À retenir : la discrétion est la meilleure des manières.', 6, false) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.elegance_lessons (id, category, title, content, daily_order, is_premium) VALUES ('e7675125-4906-58c7-8190-4429cfb187fd', 'vestimentaire', 'Nouer une écharpe : le nœud parisien', 'Un nœud simple, chic et chaud.
• Pliez l’écharpe en deux dans la longueur.
• Posez-la autour du cou, la boucle d’un côté, les deux pans de l’autre.
• Glissez les deux pans dans la boucle, puis ajustez sans serrer.
À retenir : une matière naturelle (laine, cachemire, soie) tombe mieux et dure plus longtemps.', 7, false) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.elegance_lessons (id, category, title, content, daily_order, is_premium) VALUES ('af605a13-40c5-5a77-aa7f-1182162d2eae', 'soin_corps', 'Prendre soin de ses cheveux selon leur texture', 'Chaque texture a ses besoins.
• Cheveux bouclés et crépus : hydratation et nutrition, peu de shampoing, démêlage sur cheveux humides.
• Cheveux fins : soins légers, rinçage soigné, pas d’excès d’huile.
• Pour tous : limiter la chaleur et protéger les longueurs la nuit (taie en satin, foulard).
À retenir : observez vos cheveux, ils vous disent ce dont ils ont besoin.', 8, false) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.elegance_lessons (id, category, title, content, daily_order, is_premium) VALUES ('11146a64-2b66-5b89-b8d8-df7618ef3bdc', 'bienseance', 'Remercier par écrit', 'Un mot de remerciement écrit laisse une trace durable.
• Envoyez-le dans les deux jours qui suivent l’attention reçue.
• Soyez précise : nommez le cadeau ou le moment partagé.
• Trois phrases suffisent : merci, ce que cela vous a apporté, un vœu pour la personne.
À retenir : la gratitude exprimée nourrit les relations.', 9, false) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.elegance_lessons (id, category, title, content, daily_order, is_premium) VALUES ('36bb8973-be03-5da1-a888-54fce1d18aec', 'art_table', 'Recevoir chez soi sans stress', 'Recevoir, c’est d’abord accueillir.
• Préparez à l’avance un plat simple, que vous maîtrisez.
• Mettez la table la veille si possible.
• Accueillez vos invités vous-même, avec quelque chose à boire dès leur arrivée.
À retenir : vos invités se souviendront de votre présence, pas de la perfection du repas.', 10, false) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.elegance_lessons (id, category, title, content, daily_order, is_premium) VALUES ('9fe061d1-2555-5742-947f-2b387df17d3d', 'vestimentaire', 'Bâtir une garde-robe capsule', 'Moins de pièces, mieux choisies, toutes assorties.
• Choisissez deux ou trois couleurs de base qui vont ensemble.
• Privilégiez des coupes intemporelles et des matières de qualité.
• Avant chaque achat, demandez-vous avec combien de pièces il s’accorde.
À retenir : une garde-robe pensée simplifie les matins et respecte le budget.', 11, false) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.elegance_lessons (id, category, title, content, daily_order, is_premium) VALUES ('c7bb8b14-c2f4-5a00-84d1-6aef4e1c450e', 'soin_corps', 'L’hydratation commence dans le verre d’eau', 'La peau, l’énergie et la concentration dépendent de l’eau.
• Gardez une bouteille ou un verre à portée de main.
• Buvez un verre au réveil et un à chaque repas.
• Les tisanes et les fruits riches en eau comptent aussi.
À retenir : prendre soin de soi passe par des gestes simples et répétés.', 12, false) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.language_lessons (id, language_code, cefr_level, title, content_json, audio_url, is_premium) VALUES ('a2ae4f0d-0fc5-55b5-93ce-9c906173c61d', 'en', 'A1', 'Se présenter', '{"intro":"Les premières phrases pour dire bonjour et faire connaissance en anglais."}'::jsonb, NULL, false) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('79a2faf4-af3c-5e09-a4db-17517539089a', 'a2ae4f0d-0fc5-55b5-93ce-9c906173c61d', 'Hello', 'Bonjour', '/həˈləʊ/', 'Hello, I am Marie.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('207e33cf-a76d-534a-8028-c72d5ada6435', 'a2ae4f0d-0fc5-55b5-93ce-9c906173c61d', 'Thank you', 'Merci', '/ˈθæŋk juː/', 'Thank you for your help.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('f04d0c51-0d6e-5858-ab1a-2ea43bab585a', 'a2ae4f0d-0fc5-55b5-93ce-9c906173c61d', 'Please', 'S’il vous plaît', '/pliːz/', 'A glass of water, please.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('06be69a8-99e3-5682-871d-536bc6be73cc', 'a2ae4f0d-0fc5-55b5-93ce-9c906173c61d', 'Goodbye', 'Au revoir', '/ɡʊdˈbaɪ/', 'Goodbye, see you tomorrow.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('eed1ca66-22a5-5dfc-82d1-91eab23b6b4e', 'a2ae4f0d-0fc5-55b5-93ce-9c906173c61d', 'My name is', 'Je m’appelle', NULL, 'My name is Grace.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('4229bc4c-9a51-5212-bcf8-a8f21e0af1f7', 'a2ae4f0d-0fc5-55b5-93ce-9c906173c61d', 'Nice to meet you', 'Ravie de vous rencontrer', NULL, 'Nice to meet you, John.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('c5135a92-3b81-5dbb-9a00-9c5e288b9305', 'a2ae4f0d-0fc5-55b5-93ce-9c906173c61d', 'How are you?', 'Comment allez-vous ?', NULL, 'Hello Anna, how are you?') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('a061c62e-55ef-5a40-95e0-968c7acfd479', 'a2ae4f0d-0fc5-55b5-93ce-9c906173c61d', 'I''m fine', 'Je vais bien', NULL, 'I''m fine, thank you.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.language_lessons (id, language_code, cefr_level, title, content_json, audio_url, is_premium) VALUES ('fc5ff45a-4659-5ca0-823e-284e2532a0be', 'en', 'A1', 'Au café', '{"intro":"Commander une boisson et demander l’addition avec assurance."}'::jsonb, NULL, false) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('a02640ff-09fd-5072-9136-f3641f408259', 'fc5ff45a-4659-5ca0-823e-284e2532a0be', 'Coffee', 'Café', '/ˈkɒfi/', 'A coffee, please.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('6c5328e0-97c3-5ca4-9ae3-37390d65d239', 'fc5ff45a-4659-5ca0-823e-284e2532a0be', 'Tea', 'Thé', '/tiː/', 'I would like a tea.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('75e9da6e-6666-5cf6-aa5b-67fb4e4fda63', 'fc5ff45a-4659-5ca0-823e-284e2532a0be', 'Water', 'Eau', '/ˈwɔːtə/', 'Can I have some water?') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('260ff6a9-a0d1-5c14-9373-c576af526d68', 'fc5ff45a-4659-5ca0-823e-284e2532a0be', 'The bill', 'L’addition', NULL, 'Can I have the bill, please?') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('613c1473-df1f-53ca-b0ea-b5063ab64822', 'fc5ff45a-4659-5ca0-823e-284e2532a0be', 'How much is it?', 'Combien ça coûte ?', NULL, 'How much is it?') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('548a06d8-9875-5e1b-a491-6067c2054eed', 'fc5ff45a-4659-5ca0-823e-284e2532a0be', 'I would like', 'Je voudrais', NULL, 'I would like a croissant.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.language_lessons (id, language_code, cefr_level, title, content_json, audio_url, is_premium) VALUES ('057b7759-ab3b-55a0-88fa-b6fdf0907ba7', 'en', 'A2', 'Raconter sa journée', '{"intro":"Parler de ses activités avec le passé simple anglais (prétérit)."}'::jsonb, NULL, true) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('8fb71e4f-ac45-5b12-9210-e77140f15e49', '057b7759-ab3b-55a0-88fa-b6fdf0907ba7', 'Yesterday', 'Hier', '/ˈjestədeɪ/', 'Yesterday I went to the gym.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('1e9bdc71-cea0-56c3-a848-6bfcc792f277', '057b7759-ab3b-55a0-88fa-b6fdf0907ba7', 'Morning', 'Matin', '/ˈmɔːnɪŋ/', 'This morning I prayed.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('e24ba255-b417-534d-a0d4-e9d7903690ca', '057b7759-ab3b-55a0-88fa-b6fdf0907ba7', 'I worked', 'J’ai travaillé', NULL, 'I worked from home.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('36eef244-b3e8-5b55-b0f3-ee5dfc9502e1', '057b7759-ab3b-55a0-88fa-b6fdf0907ba7', 'I went', 'Je suis allée', NULL, 'I went to church on Sunday.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('d470e74c-4f47-5139-aca2-76021a147021', '057b7759-ab3b-55a0-88fa-b6fdf0907ba7', 'Then', 'Ensuite', '/ðen/', 'Then I read a book.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('5d50bcd2-b5b7-556f-8898-a523ccb42857', '057b7759-ab3b-55a0-88fa-b6fdf0907ba7', 'Tired', 'Fatiguée', '/ˈtaɪəd/', 'I was tired but happy.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.language_lessons (id, language_code, cefr_level, title, content_json, audio_url, is_premium) VALUES ('fce0da80-86fb-5502-ae5f-d09324af4d36', 'fr', 'A1', 'Introducing yourself', '{"intro":"Your first French phrases to greet people and get acquainted."}'::jsonb, NULL, false) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('5c06da31-60ad-5eac-9312-e28bee9f3bad', 'fce0da80-86fb-5502-ae5f-d09324af4d36', 'Bonjour', 'Hello', '/bɔ̃.ʒuʁ/', 'Bonjour, je suis Marie.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('ab65a748-69eb-547e-a8c0-dd62fd2b0537', 'fce0da80-86fb-5502-ae5f-d09324af4d36', 'Merci', 'Thank you', '/mɛʁ.si/', 'Merci pour votre aide.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('0d190a4c-dc1f-5231-88d8-84009204a751', 'fce0da80-86fb-5502-ae5f-d09324af4d36', 'S’il vous plaît', 'Please', '/sil vu plɛ/', 'Un verre d’eau, s’il vous plaît.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('46ad36ea-2346-5aca-bd8e-6b86f14d4a20', 'fce0da80-86fb-5502-ae5f-d09324af4d36', 'Au revoir', 'Goodbye', '/o ʁə.vwaʁ/', 'Au revoir, à demain.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('406ad29b-58f9-570c-a441-36eae7f51dcd', 'fce0da80-86fb-5502-ae5f-d09324af4d36', 'Je m’appelle', 'My name is', '/ʒə ma.pɛl/', 'Je m’appelle Grace.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('31617e06-0873-556b-b206-dbafe125c67c', 'fce0da80-86fb-5502-ae5f-d09324af4d36', 'Enchantée', 'Nice to meet you', '/ɑ̃.ʃɑ̃.te/', 'Enchantée, Jean.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('efce7916-e779-5e6b-bd03-76c83aee8be1', 'fce0da80-86fb-5502-ae5f-d09324af4d36', 'Comment allez-vous ?', 'How are you?', NULL, 'Bonjour Anna, comment allez-vous ?') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('d31b493f-07fa-5310-90e0-09b90bc05e50', 'fce0da80-86fb-5502-ae5f-d09324af4d36', 'Je vais bien', 'I''m fine', NULL, 'Je vais bien, merci.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.language_lessons (id, language_code, cefr_level, title, content_json, audio_url, is_premium) VALUES ('f99e1e44-12e8-5488-aeed-958943ce0ec8', 'fr', 'A1', 'At the café', '{"intro":"Order a drink and ask for the bill with confidence."}'::jsonb, NULL, false) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('0322b822-e972-5bda-8d80-47e68e6dbebd', 'f99e1e44-12e8-5488-aeed-958943ce0ec8', 'Un café', 'A coffee', '/œ̃ ka.fe/', 'Un café, s’il vous plaît.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('01bbfb86-b366-594b-bc2e-578d0658b4e6', 'f99e1e44-12e8-5488-aeed-958943ce0ec8', 'Un thé', 'A tea', '/œ̃ te/', 'Je voudrais un thé.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('614365ef-600b-56c0-88f0-c2af00a12f75', 'f99e1e44-12e8-5488-aeed-958943ce0ec8', 'De l’eau', 'Some water', '/də lo/', 'Je peux avoir de l’eau ?') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('ec022114-8f36-595b-a58e-a4d50d4db60f', 'f99e1e44-12e8-5488-aeed-958943ce0ec8', 'L’addition', 'The bill', '/la.di.sjɔ̃/', 'L’addition, s’il vous plaît.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('896ff0b5-23a4-5dd5-baeb-2c1a022763e5', 'f99e1e44-12e8-5488-aeed-958943ce0ec8', 'Combien ?', 'How much?', '/kɔ̃.bjɛ̃/', 'Combien ça coûte ?') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('8d571ae7-3476-5902-bc4e-bcc7c4081e1e', 'f99e1e44-12e8-5488-aeed-958943ce0ec8', 'Je voudrais', 'I would like', '/ʒə vu.dʁɛ/', 'Je voudrais un croissant.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.language_lessons (id, language_code, cefr_level, title, content_json, audio_url, is_premium) VALUES ('09753ae2-d36c-55fb-b5c8-14133f928f25', 'fr', 'A2', 'Telling your day', '{"intro":"Talk about your activities with the French past tense (passé composé)."}'::jsonb, NULL, true) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('79caa699-5d4f-5b41-8287-e6050e11fb20', '09753ae2-d36c-55fb-b5c8-14133f928f25', 'Hier', 'Yesterday', '/jɛʁ/', 'Hier, je suis allée à la salle de sport.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('d323beb6-2422-5a82-aaa9-3bc41ac6c1bf', '09753ae2-d36c-55fb-b5c8-14133f928f25', 'Le matin', 'In the morning', '/lə ma.tɛ̃/', 'Le matin, je prie.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('ec81ee14-ca0d-5e43-b0a7-9335b7fa725d', '09753ae2-d36c-55fb-b5c8-14133f928f25', 'J’ai travaillé', 'I worked', '/ʒe tʁa.va.je/', 'J’ai travaillé à la maison.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('d48818a6-7eaa-542b-94d2-4a3eedad65b8', '09753ae2-d36c-55fb-b5c8-14133f928f25', 'Je suis allée', 'I went', NULL, 'Je suis allée à l’église dimanche.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('0e4e77df-f2a5-5561-8738-bb1565a4dc02', '09753ae2-d36c-55fb-b5c8-14133f928f25', 'Ensuite', 'Then', '/ɑ̃.sɥit/', 'Ensuite, j’ai lu un livre.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.vocabulary_words (id, lesson_id, term, translation, phonetic, context_sentence) VALUES ('7363c50c-070d-5377-bfd7-af04b7668066', '09753ae2-d36c-55fb-b5c8-14133f928f25', 'Fatiguée', 'Tired', '/fa.ti.ɡe/', 'J’étais fatiguée mais heureuse.') ON CONFLICT (id) DO NOTHING;

INSERT INTO public.library_books (id, title, author, summary, key_points_json, takeaways_json, debate_topics_json, current_events_link, is_premium) VALUES ('8dfeadcd-7eeb-529c-ab4a-ab515892edcc', 'L’Imitation de Jésus-Christ', 'Thomas a Kempis (attribuée), XVe siècle', 'Un classique de la spiritualité chrétienne, en quatre livres, qui invite à une vie intérieure simple, humble et tournée vers le Christ.', '["La vraie grandeur se trouve dans l’humilité, et non dans le savoir ou l’apparence.","La vie intérieure se nourrit du silence, de la prière et du détachement des choses passagères.","Les épreuves peuvent devenir un chemin de croissance lorsqu’on les vit avec confiance."]'::jsonb, '["Prendre chaque jour un moment de silence intérieur.","Préférer servir plutôt qu’être remarquée."]'::jsonb, '["Le détachement prôné par le livre est-il compatible avec l’ambition professionnelle d’aujourd’hui ?"]'::jsonb, 'À l’heure des notifications permanentes, le livre résonne comme un plaidoyer pour l’attention et le silence.', true) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.library_books (id, title, author, summary, key_points_json, takeaways_json, debate_topics_json, current_events_link, is_premium) VALUES ('32c61962-a124-5b97-a232-d45f4952d325', 'Lettres à un jeune poète', 'Rainer Maria Rilke, 1929 (posthume)', 'Dix lettres adressées à un jeune homme qui doutait de sa vocation : un appel à la patience, à la solitude féconde et à l’écoute de soi.', '["Chercher en soi-même la nécessité de ce que l’on veut accomplir.","Accepter la solitude comme un espace où l’on grandit.","Être patient avec ce qui n’est pas encore résolu, et apprendre à aimer les questions elles-mêmes."]'::jsonb, '["Avant de se lancer, se demander : est-ce que je le ferais même sans être vue ?","Laisser du temps au temps dans ses projets."]'::jsonb, '["Faut-il toujours suivre sa vocation, même au prix de la sécurité ?"]'::jsonb, 'Une lecture précieuse face à la pression de réussir vite et de tout montrer en ligne.', true) ON CONFLICT (id) DO NOTHING;
