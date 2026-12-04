import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
export const schema=readFileSync(new URL('../worker/001-classroom.sql',import.meta.url),'utf8');
export class D1 {
 constructor(){this.db=new DatabaseSync(':memory:');this.db.exec(schema);this.db.exec(readFileSync(new URL('../worker/002-passwords.sql',import.meta.url),'utf8'));}
 prepare(sql){const db=this.db;let args=[];const s={bind(...a){args=a;return s;},async first(){return db.prepare(sql).get(...args)||null;},async all(){return {results:db.prepare(sql).all(...args)};},async run(){const r=db.prepare(sql).run(...args);return {meta:{changes:Number(r.changes)}};}};return s;}
 async batch(items){this.db.exec('BEGIN');try{const r=[];for(const s of items)r.push(await s.run());this.db.exec('COMMIT');return r;}catch(e){this.db.exec('ROLLBACK');throw e;}}
}
