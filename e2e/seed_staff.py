import hashlib
import json
import os
import shutil
import sys
from pathlib import Path

BACKEND_DIR = Path(os.environ['E2E_BACKEND_DIR']).resolve()
os.chdir(BACKEND_DIR)
sys.path.insert(0, str(BACKEND_DIR))

import tests.postgres_support as support
from database.staff_auth import create_staff_account
from database.password_auth import set_user_password
from database.news import create_news

queries = support.queries
queries.db(
    '''
    TRUNCATE users, tag, games, positions, affiliations, admins, chats,
    youtube_publications, youtube_api_usage, admin_audit_log, wish_events,
    news_posts, calendar_event, calendar_activity_cycle, calendar_activity,
    auth_login_attempts, staff_accounts, staff_login_attempts, staff_audit_log
    RESTART IDENTITY CASCADE
    '''
).close()
queries.db("DELETE FROM character_catalog WHERE id IN ('e2e-role', 'e2e-remote-role', 'e2e-hsr-role')").close()
queries.db(
    '''
    INSERT INTO games (code, name) VALUES
    ('genshin', 'Genshin Impact'), ('hsr', 'Honkai: Star Rail'),
    ('zzz', 'Zenless Zone Zero'), ('dependent_game', 'E2E Dependent Game')
    '''
).close()
create_staff_account('e2e_owner', 'E2E Owner', 'OWNER', 'E2E-Owner-Password-2026!')
create_staff_account('e2e_admin', 'E2E Admin', 'ADMIN', 'E2E-Admin-Password-2026!')
create_staff_account('e2e_content', 'E2E Content', 'CONTENT', 'E2E-Content-Password-2026!')
first = queries.ensure_user(930001, 'e2e_first_owner')
second = queries.ensure_user(930002, 'e2e_second_owner')
account = queries.ensure_user(930003, 'e2e_player')
set_user_password(account['id'], 'e2e_player', 'E2E-Player-Password-2026!')
avatar_file_id = 'e2e-avatar-file-id'
cache_dir = BACKEND_DIR / 'data' / 'test-media'
cache_dir.mkdir(parents=True, exist_ok=True)
avatar_path = cache_dir / (hashlib.sha256(avatar_file_id.encode()).hexdigest() + '.webp')
shutil.copyfile(BACKEND_DIR / 'web' / 'static' / 'tierlists' / 'characters' / 'furina.webp', avatar_path)
queries.db(
    'UPDATE users SET avatar_file_id = %s, avatar_updated_at = now() WHERE id = %s',
    (avatar_file_id, account['id']),
).close()
queries.db(
    'INSERT INTO user_games (user_id, game_code) VALUES (%s, %s)',
    (first['id'], 'dependent_game'),
).close()
queries.db(
    '''
    INSERT INTO calendar_event (game_code, title, description, event_type, start_date, end_date, url)
    VALUES ('dependent_game', 'E2E Stream', '', 'stream', '2026-12-18', '2026-12-18', 'https://example.com/stream')
    '''
).close()
for catalog_id, name, game_code in [
    ('e2e-role', 'E2E Канон', 'genshin'),
    ('e2e-remote-role', 'E2E Удалённый канон', 'genshin'),
    ('e2e-hsr-role', 'E2E HSR Канон', 'hsr'),
]:
    queries.db(
        '''
        INSERT INTO character_catalog (id, game_code, name, image, data, position)
        VALUES (%s, %s, %s, '/static/api-media-link.svg', %s::jsonb, 0)
        ''',
        (catalog_id, game_code, name, json.dumps({
            'id': catalog_id, 'name': name, 'game': game_code,
            'image': '/static/api-media-link.svg',
            'region': {'id': 'unknown', 'name': 'Неизвестно'},
            'element': {'id': 'unknown', 'name': 'Неизвестно'},
            'gender': {'id': 'unknown', 'name': 'Неизвестно'},
            'availability': 'npc',
        })),
    ).close()
queries.db(
    'INSERT INTO character (owner_user_id, name, catalog_id) VALUES (%s, %s, %s)',
    (first['id'], 'E2E Исходная роль', 'e2e-role'),
).close()
for index in range(3):
    queries.db(
        'INSERT INTO character (owner_user_id, name, catalog_id) VALUES (%s, %s, %s)',
        (second['id'], f'E2E Занятая роль {index}', 'e2e-role'),
    ).close()
for index, (tag_name, catalog_id, caption) in enumerate([
    ('e2e_gallery_genshin', 'e2e-role', 'E2E Genshin Photo'),
    ('e2e_gallery_hsr', 'e2e-hsr-role', 'E2E HSR Photo'),
]):
    tag = queries.create_tag(tag_name)
    queries.db(
        "INSERT INTO tag_character (tag_id, character_id, relation) VALUES (%s, %s, 'main')",
        (tag['id'], catalog_id),
    ).close()
    file_id = f'e2e-gallery-file-{index}'
    media_path = cache_dir / (hashlib.sha256(file_id.encode()).hexdigest() + '.webp')
    shutil.copyfile(BACKEND_DIR / 'web' / 'static' / 'tierlists' / 'characters' / 'furina.webp', media_path)
    queries.log_tag_usage(
        tag['id'], 100 + index, first['tg_id'], 'photo', chat_id=200,
        media_file_id=file_id, media_file_unique_id=file_id + '-unique', caption=caption,
    )
news_filename = 'd' * 32 + '.webp'
uploads_dir = cache_dir / 'uploads'
uploads_dir.mkdir(parents=True, exist_ok=True)
shutil.copyfile(BACKEND_DIR / 'web' / 'static' / 'tierlists' / 'characters' / 'furina.webp', uploads_dir / news_filename)
news_image = '/media/news/' + news_filename
create_news(
    930003, 'E2E News Media', 'Summary', f'Текст\n\n![Кадр]({news_image})', True,
    cover_image=news_image, cover_alt='Кадр', tags=['e2e'],
)
print('E2E staff database seeded')
