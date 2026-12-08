CREATE VIRTUAL TABLE `notes_fts` USING fts5(id UNINDEXED, title, body, tokenize = 'unicode61 remove_diacritics 2');
