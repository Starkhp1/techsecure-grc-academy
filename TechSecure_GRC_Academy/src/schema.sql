PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT NOT NULL,username TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('admin','student')),created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),csrf TEXT NOT NULL,expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS risks(owner_id TEXT NOT NULL REFERENCES users(id),id TEXT NOT NULL,data TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(owner_id,id));
CREATE TABLE IF NOT EXISTS exercise_states(owner_id TEXT NOT NULL,risk_id TEXT NOT NULL,data TEXT NOT NULL DEFAULT '{}',PRIMARY KEY(owner_id,risk_id),FOREIGN KEY(owner_id,risk_id) REFERENCES risks(owner_id,id));
CREATE TABLE IF NOT EXISTS attempts(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL,risk_id TEXT NOT NULL,stage INTEGER NOT NULL,answers TEXT NOT NULL,criteria TEXT NOT NULL,created_at TEXT NOT NULL,FOREIGN KEY(owner_id,risk_id) REFERENCES risks(owner_id,id));
CREATE TABLE IF NOT EXISTS evaluations(id TEXT PRIMARY KEY,attempt_id TEXT NOT NULL REFERENCES attempts(id),owner_id TEXT NOT NULL REFERENCES users(id),evaluator_id TEXT NOT NULL REFERENCES users(id),source TEXT NOT NULL,data TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS evaluations_attempt ON evaluations(owner_id,attempt_id);
CREATE TABLE IF NOT EXISTS plans(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL,risk_id TEXT NOT NULL,data TEXT NOT NULL,FOREIGN KEY(owner_id,risk_id) REFERENCES risks(owner_id,id));
CREATE TABLE IF NOT EXISTS documents(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL REFERENCES users(id),kind TEXT NOT NULL,data TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS document_versions(id TEXT PRIMARY KEY,document_id TEXT NOT NULL,owner_id TEXT NOT NULL REFERENCES users(id),data TEXT NOT NULL,version INTEGER NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS reviews(id TEXT PRIMARY KEY,document_id TEXT NOT NULL,owner_id TEXT NOT NULL REFERENCES users(id),evaluator_id TEXT NOT NULL REFERENCES users(id),version INTEGER NOT NULL,source TEXT NOT NULL,data TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS settings(owner_id TEXT PRIMARY KEY REFERENCES users(id),data TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS change_log(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL REFERENCES users(id),entity TEXT NOT NULL,action TEXT NOT NULL,before_data TEXT,after_data TEXT,created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS log_owner ON change_log(owner_id,created_at);
CREATE INDEX IF NOT EXISTS log_owner_entity ON change_log(owner_id,entity);
CREATE TABLE IF NOT EXISTS public_portfolios(token TEXT PRIMARY KEY,owner_id TEXT NOT NULL REFERENCES users(id),data TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS evidence_files(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL,risk_id TEXT NOT NULL,filename TEXT NOT NULL,mime TEXT NOT NULL,bytes INTEGER NOT NULL,sha256 TEXT NOT NULL,data BLOB NOT NULL,created_at TEXT NOT NULL,FOREIGN KEY(owner_id,risk_id) REFERENCES risks(owner_id,id));
CREATE TABLE IF NOT EXISTS tutor_messages(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL,risk_id TEXT NOT NULL,stage INTEGER NOT NULL CHECK(stage BETWEEN 0 AND 3),role TEXT NOT NULL CHECK(role IN ('user','assistant')),source TEXT NOT NULL,content TEXT NOT NULL,status TEXT NOT NULL,request_id TEXT NOT NULL,error TEXT,created_at TEXT NOT NULL,FOREIGN KEY(owner_id,risk_id) REFERENCES risks(owner_id,id));
CREATE UNIQUE INDEX IF NOT EXISTS tutor_request ON tutor_messages(owner_id,request_id,role);
CREATE INDEX IF NOT EXISTS tutor_thread ON tutor_messages(owner_id,risk_id,stage,created_at);
CREATE TABLE IF NOT EXISTS audit_evidence(
 id TEXT PRIMARY KEY,
 owner_id TEXT NOT NULL REFERENCES users(id),
 criterion_id TEXT NOT NULL,
 criterion_type TEXT NOT NULL DEFAULT 'audit-criterion' CHECK(criterion_type='audit-criterion'),
 kind TEXT NOT NULL CHECK(kind IN ('apresentada','encerramento')),
 title TEXT NOT NULL,
 description TEXT NOT NULL,
 filename TEXT,
 mime TEXT,
 bytes INTEGER,
 sha256 TEXT,
 data BLOB,
 created_at TEXT NOT NULL,
 FOREIGN KEY(owner_id,criterion_type,criterion_id) REFERENCES grc_catalog(owner_id,type,id)
);
CREATE INDEX IF NOT EXISTS audit_evidence_criterion ON audit_evidence(owner_id,criterion_id,kind);
CREATE TABLE IF NOT EXISTS tour_steps(
 id TEXT PRIMARY KEY,
 position INTEGER NOT NULL,
 origin TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data))
);
CREATE TABLE IF NOT EXISTS tour_copy(
 id TEXT PRIMARY KEY CHECK(id='default'),
 origin TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data))
);
CREATE TABLE IF NOT EXISTS tour_progress(
 owner_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 route TEXT NOT NULL CHECK(route IN ('full','risks','policy','audit','nist')),
 step_id TEXT NOT NULL REFERENCES tour_steps(id),
 completed INTEGER NOT NULL CHECK(completed IN (0,1))
);
CREATE TABLE IF NOT EXISTS guided_lesson_chapters(
 id TEXT PRIMARY KEY,
 position INTEGER NOT NULL,
 origin TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data))
);
CREATE TABLE IF NOT EXISTS guided_lesson_steps(
 chapter_id TEXT NOT NULL REFERENCES guided_lesson_chapters(id),
 id TEXT NOT NULL,
 position INTEGER NOT NULL,
 origin TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)),
 PRIMARY KEY(chapter_id,id)
);
CREATE TABLE IF NOT EXISTS guided_lesson_questions(
 chapter_id TEXT NOT NULL REFERENCES guided_lesson_chapters(id),
 id TEXT NOT NULL,
 position INTEGER NOT NULL,
 origin TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)),
 PRIMARY KEY(chapter_id,id)
);
CREATE TABLE IF NOT EXISTS guided_lesson_progress(
 owner_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 chapter_id TEXT NOT NULL REFERENCES guided_lesson_chapters(id),
 cursor INTEGER NOT NULL CHECK(cursor>=0)
);
CREATE TABLE IF NOT EXISTS guided_lesson_completed(
 owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 chapter_id TEXT NOT NULL REFERENCES guided_lesson_chapters(id),
 PRIMARY KEY(owner_id,chapter_id)
);
CREATE TABLE IF NOT EXISTS guided_lesson_answered(
 owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 chapter_id TEXT NOT NULL,
 question_id TEXT NOT NULL,
 PRIMARY KEY(owner_id,chapter_id,question_id),
 FOREIGN KEY(chapter_id,question_id) REFERENCES guided_lesson_questions(chapter_id,id)
);
