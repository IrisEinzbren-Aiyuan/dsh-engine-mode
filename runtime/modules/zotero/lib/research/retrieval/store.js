import { DatabaseSync } from 'node:sqlite';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { invalid, string } from '../store.js';
export class Cache {
    db;
    owner;
    constructor(store, session) {
        if (!session)
            invalid('请在 DSH 会话内检索');
        this.owner = JSON.stringify([store.library, session]);
        const path = store.db.prepare('PRAGMA database_list').get().file;
        this.db = new DatabaseSync(join(dirname(String(path)), 'retrieval.sqlite'));
        this.db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS objects(owner TEXT,id TEXT,kind TEXT,updated INTEGER,body TEXT,PRIMARY KEY(owner,id));
    CREATE INDEX IF NOT EXISTS expiry ON objects(updated);`);
        this.db.prepare('DELETE FROM objects WHERE updated<?').run(Date.now() - 30 * 86400000);
    }
    put(kind, data, id = randomUUID()) {
        this.db
            .prepare('INSERT OR REPLACE INTO objects VALUES(?,?,?,?,?)')
            .run(this.owner, id, kind, Date.now(), JSON.stringify(data));
        return id;
    }
    touch(kind, id) {
        return (this.db
            .prepare('UPDATE objects SET updated=? WHERE owner=? AND kind=? AND id=?')
            .run(Date.now(), this.owner, kind, id).changes !== 0);
    }
    recent() {
        return this.db
            .prepare("SELECT id,updated,json_extract(body,'$.state') state,json_extract(body,'$.operation') operation,json_array_length(body,'$.rows') total,json_extract(body,'$.resultSetId') resultSetId FROM objects WHERE owner=? AND kind='job' ORDER BY updated DESC LIMIT 10")
            .all(this.owner);
    }
    find(kind, id) {
        const row = this.db
            .prepare('SELECT body FROM objects WHERE owner=? AND kind=? AND id=?')
            .get(this.owner, kind, string(id));
        return row ? JSON.parse(String(row.body)) : undefined;
    }
    get(kind, id) {
        return this.find(kind, id) ?? invalid('当前会话或文库没有该检索记录，可能已过期，请重新检索');
    }
}
