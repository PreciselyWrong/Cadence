package ch.nicolab.cadence.tasks.data

import androidx.room.Dao
import androidx.room.Embedded
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
import androidx.room.Upsert
import kotlinx.coroutines.flow.Flow

data class TaskRow(
    @Embedded val task: TaskEntity,
    /** Une opération d'envoi attend pour cette tâche. */
    val pendingSync: Boolean,
    /** La tâche vient d'une ligne d'un fichier TODO.md (`source_key`). */
    val fileBacked: Boolean = false,
    /** La tâche porte l'étiquette système `someday` : « Plus tard ». */
    val someday: Boolean = false,
)

data class InboxRow(
    @Embedded val item: InboxItemEntity,
    val pendingSync: Boolean,
)

/*
 * Les listes complètes se lisent dans une transaction : au-delà de 2 Mo, SQLite les rend en plusieurs fenêtres,
 * et une synchro qui écrit entre deux fenêtres faisait planter l'app (« Couldn't read row »).
 */
@Dao
interface TaskDao {
    @Transaction
    @Query(
        """SELECT tasks.*, EXISTS(SELECT 1 FROM outbox WHERE outbox.entity = 'task' AND outbox.uid = tasks.uid) AS pendingSync,
        tasks.sourceKey IS NOT NULL AS fileBacked,
        EXISTS(SELECT 1 FROM tags WHERE tags.name = 'someday' AND tasks.tagUidsJson LIKE '%"' || tags.uid || '"%') AS someday
        FROM tasks WHERE parentTaskUid IS NULL""",
    )
    fun observeTopLevel(): Flow<List<TaskRow>>

    @Transaction
    @Query(
        """SELECT tasks.*, EXISTS(SELECT 1 FROM outbox WHERE outbox.entity = 'task' AND outbox.uid = tasks.uid) AS pendingSync,
        tasks.sourceKey IS NOT NULL AS fileBacked,
        EXISTS(SELECT 1 FROM tags WHERE tags.name = 'someday' AND tasks.tagUidsJson LIKE '%"' || tags.uid || '"%') AS someday
        FROM tasks""",
    )
    fun observeEvery(): Flow<List<TaskRow>>

    @Query(
        """SELECT tasks.*, EXISTS(SELECT 1 FROM outbox WHERE outbox.entity = 'task' AND outbox.uid = tasks.uid) AS pendingSync,
        tasks.sourceKey IS NOT NULL AS fileBacked,
        EXISTS(SELECT 1 FROM tags WHERE tags.name = 'someday' AND tasks.tagUidsJson LIKE '%"' || tags.uid || '"%') AS someday
        FROM tasks WHERE uid = :uid""",
    )
    fun observeOne(uid: String): Flow<TaskRow?>

    @Transaction
    @Query(
        """SELECT tasks.*, EXISTS(SELECT 1 FROM outbox WHERE outbox.entity = 'task' AND outbox.uid = tasks.uid) AS pendingSync,
        tasks.sourceKey IS NOT NULL AS fileBacked,
        EXISTS(SELECT 1 FROM tags WHERE tags.name = 'someday' AND tasks.tagUidsJson LIKE '%"' || tags.uid || '"%') AS someday
        FROM tasks WHERE parentTaskUid = :parentUid""",
    )
    fun observeChildren(parentUid: String): Flow<List<TaskRow>>

    @Query("SELECT * FROM tasks WHERE uid = :uid")
    suspend fun get(uid: String): TaskEntity?

    @Upsert
    suspend fun upsert(task: TaskEntity)

    /** Tâches dont le nom ou la note contient [needle] (en minuscules, sans schéma) et qui ne sont pas closes. */
    @Query(
        """SELECT * FROM tasks WHERE status NOT IN (:closed)
        AND (instr(lower(name), :needle) > 0 OR instr(lower(COALESCE(note, '')), :needle) > 0) LIMIT :limit""",
    )
    suspend fun openMentioning(needle: String, closed: List<Int>, limit: Int): List<TaskEntity>

    @Query("DELETE FROM tasks WHERE uid = :uid")
    suspend fun delete(uid: String)

    @Query("UPDATE tasks SET sectionUid = NULL, sectionPosition = NULL WHERE sectionUid = :sectionUid")
    suspend fun clearSection(sectionUid: String)

    @Query("DELETE FROM tasks WHERE uid NOT IN (SELECT uid FROM outbox WHERE entity = 'task')")
    suspend fun deleteSynced()
}

@Dao
interface ProjectDao {
    @Query("SELECT * FROM projects ORDER BY name COLLATE NOCASE")
    fun observeAll(): Flow<List<ProjectEntity>>

    @Query("SELECT * FROM projects")
    suspend fun all(): List<ProjectEntity>

    @Query("SELECT * FROM projects WHERE uid = :uid")
    suspend fun get(uid: String): ProjectEntity?

    @Upsert
    suspend fun upsert(project: ProjectEntity)

    @Query("DELETE FROM projects WHERE uid = :uid")
    suspend fun delete(uid: String)

    @Query("DELETE FROM projects")
    suspend fun deleteAll()
}

@Dao
interface ProjectSectionDao {
    @Query("SELECT * FROM project_sections WHERE projectUid = :projectUid ORDER BY position ASC, uid ASC")
    fun observeForProject(projectUid: String): Flow<List<ProjectSectionEntity>>

    @Query("SELECT * FROM project_sections WHERE projectUid = :projectUid ORDER BY position ASC, uid ASC")
    suspend fun listForProject(projectUid: String): List<ProjectSectionEntity>

    @Query("SELECT * FROM project_sections WHERE uid = :uid")
    suspend fun get(uid: String): ProjectSectionEntity?

    @Upsert
    suspend fun upsert(section: ProjectSectionEntity)

    @Query("DELETE FROM project_sections WHERE uid = :uid")
    suspend fun delete(uid: String)

    @Query("DELETE FROM project_sections WHERE uid NOT IN (SELECT uid FROM outbox WHERE entity = 'project_section')")
    suspend fun deleteSynced()
}

@Dao
interface AreaDao {
    @Query("SELECT * FROM areas ORDER BY name COLLATE NOCASE")
    fun observeAll(): Flow<List<AreaEntity>>

    @Query("SELECT * FROM areas WHERE uid = :uid")
    suspend fun get(uid: String): AreaEntity?

    @Upsert
    suspend fun upsert(area: AreaEntity)

    @Query("DELETE FROM areas WHERE uid = :uid")
    suspend fun delete(uid: String)

    @Query("DELETE FROM areas")
    suspend fun deleteAll()
}

@Dao
interface GoalDao {
    @Query("SELECT * FROM goals ORDER BY title COLLATE NOCASE")
    fun observeAll(): Flow<List<GoalEntity>>

    @Query("SELECT * FROM goals WHERE uid = :uid")
    suspend fun get(uid: String): GoalEntity?

    @Upsert
    suspend fun upsert(goal: GoalEntity)

    @Query("DELETE FROM goals WHERE uid = :uid")
    suspend fun delete(uid: String)

    /** Résultats clés d'un objectif : le serveur les supprime avec lui. */
    @Query("DELETE FROM goals WHERE parentGoalUid = :uid")
    suspend fun deleteKeyResults(uid: String)

    @Query("DELETE FROM goals")
    suspend fun deleteAll()
}

@Dao
interface TagDao {
    @Query("SELECT * FROM tags ORDER BY name COLLATE NOCASE")
    fun observeAll(): Flow<List<TagEntity>>

    @Query("SELECT * FROM tags")
    suspend fun all(): List<TagEntity>

    @Query("SELECT * FROM tags WHERE uid = :uid")
    suspend fun get(uid: String): TagEntity?

    @Query("SELECT * FROM tags WHERE name = :name LIMIT 1")
    suspend fun findByName(name: String): TagEntity?

    @Upsert
    suspend fun upsert(tag: TagEntity)

    @Query("DELETE FROM tags WHERE uid = :uid")
    suspend fun delete(uid: String)

    @Query("DELETE FROM tags")
    suspend fun deleteAll()
}

data class NoteRow(
    @Embedded val note: NoteEntity,
    val pendingSync: Boolean,
)

@Dao
interface NoteDao {
    @Transaction
    @Query(
        """SELECT notes.*, EXISTS(SELECT 1 FROM outbox WHERE outbox.entity = 'note' AND outbox.uid = notes.uid) AS pendingSync
        FROM notes ORDER BY pinned DESC, updatedAtRaw DESC""",
    )
    fun observeAll(): Flow<List<NoteRow>>

    @Query(
        """SELECT notes.*, EXISTS(SELECT 1 FROM outbox WHERE outbox.entity = 'note' AND outbox.uid = notes.uid) AS pendingSync
        FROM notes WHERE uid = :uid""",
    )
    fun observeOne(uid: String): Flow<NoteRow?>

    @Query("SELECT * FROM notes WHERE uid = :uid")
    suspend fun get(uid: String): NoteEntity?

    @Upsert
    suspend fun upsert(note: NoteEntity)

    @Query("DELETE FROM notes WHERE uid = :uid")
    suspend fun delete(uid: String)

    @Query("DELETE FROM notes WHERE uid NOT IN (SELECT uid FROM outbox WHERE entity = 'note')")
    suspend fun deleteSynced()
}

@Dao
interface LinkPreviewDao {
    @Query("SELECT * FROM link_previews WHERE url = :url")
    fun observe(url: String): Flow<LinkPreviewEntity?>

    @Query("SELECT * FROM link_previews WHERE url = :url")
    suspend fun get(url: String): LinkPreviewEntity?

    @Upsert
    suspend fun upsert(preview: LinkPreviewEntity)

    @Query("DELETE FROM link_previews WHERE fetchedAtMs < :olderThanMs")
    suspend fun deleteOlderThan(olderThanMs: Long)
}

data class LinkRow(
    @Embedded val link: LinkEntity,
    val pendingSync: Boolean,
)

@Dao
interface LinkDao {
    @Transaction
    @Query(
        """SELECT links.*, EXISTS(SELECT 1 FROM outbox WHERE outbox.entity = 'link' AND outbox.uid = links.uid) AS pendingSync
        FROM links ORDER BY createdAtRaw DESC""",
    )
    fun observeAll(): Flow<List<LinkRow>>

    @Query("SELECT * FROM links WHERE uid = :uid")
    suspend fun get(uid: String): LinkEntity?

    /** Liens rangés dans un projet dont l'adresse contient [needle] ; le genre exact se vérifie après. */
    @Query("SELECT * FROM links WHERE projectUid IS NOT NULL AND instr(lower(url), :needle) > 0")
    suspend fun withProjectMentioning(needle: String): List<LinkEntity>

    /** Les pages d'un projet, toutes adresses confondues : la même adresse normalisée se décide dans le repository. */
    @Query("SELECT * FROM links WHERE projectUid = :projectUid")
    suspend fun inProject(projectUid: String): List<LinkEntity>

    @Upsert
    suspend fun upsert(link: LinkEntity)

    @Query("DELETE FROM links WHERE uid = :uid")
    suspend fun delete(uid: String)

    @Query("DELETE FROM links WHERE uid NOT IN (SELECT uid FROM outbox WHERE entity = 'link')")
    suspend fun deleteSynced()
}

@Dao
interface InboxDao {
    @Transaction
    @Query(
        """SELECT inbox_items.*, EXISTS(SELECT 1 FROM outbox WHERE outbox.entity = 'inbox_item' AND outbox.uid = inbox_items.uid) AS pendingSync
        FROM inbox_items WHERE status NOT IN ('processed', 'deleted', 'trashed') ORDER BY createdAtRaw DESC""",
    )
    fun observeAll(): Flow<List<InboxRow>>

    @Query("SELECT * FROM inbox_items WHERE uid = :uid")
    suspend fun get(uid: String): InboxItemEntity?

    @Upsert
    suspend fun upsert(item: InboxItemEntity)

    @Query("DELETE FROM inbox_items WHERE uid = :uid")
    suspend fun delete(uid: String)

    @Query("DELETE FROM inbox_items WHERE uid NOT IN (SELECT uid FROM outbox WHERE entity = 'inbox_item')")
    suspend fun deleteSynced()
}

@Dao
interface OutboxDao {
    @Insert
    suspend fun insert(op: OutboxEntity)

    @Query("SELECT COUNT(*) FROM outbox")
    fun observeCount(): Flow<Int>

    @Query("SELECT * FROM outbox ORDER BY rowid LIMIT :limit")
    suspend fun pending(limit: Int): List<OutboxEntity>

    @Query("SELECT * FROM outbox WHERE entity = :entity AND uid = :uid ORDER BY rowid")
    suspend fun forUid(entity: String, uid: String): List<OutboxEntity>

    @Query("DELETE FROM outbox WHERE opId IN (:opIds)")
    suspend fun deleteByIds(opIds: List<String>)

    @Query("UPDATE outbox SET attempts = attempts + 1, lastError = :message WHERE opId IN (:opIds)")
    suspend fun markFailed(opIds: List<String>, message: String)
}

@Dao
interface FailedOpDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(op: FailedOpEntity)

    @Query("SELECT * FROM failed_ops ORDER BY atMs DESC LIMIT :limit")
    fun observeRecent(limit: Int): Flow<List<FailedOpEntity>>

    @Query("DELETE FROM failed_ops")
    suspend fun clear()
}

@Dao
interface SyncConflictDao {
    @Upsert
    suspend fun upsert(conflict: SyncConflictEntity)

    @Query("SELECT * FROM sync_conflicts ORDER BY atMs DESC")
    fun observeAll(): Flow<List<SyncConflictEntity>>

    @Query("SELECT * FROM sync_conflicts WHERE id = :id")
    suspend fun get(id: String): SyncConflictEntity?

    @Query("DELETE FROM sync_conflicts WHERE id = :id")
    suspend fun delete(id: String)
}

@Dao
interface DeferredCallDao {
    /** Remplace un appel de même clé : seul le dernier compte, et il passe en fin de file. */
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun put(call: DeferredCallEntity)

    @Query("SELECT * FROM deferred_calls ORDER BY rowid")
    suspend fun all(): List<DeferredCallEntity>

    @Query("SELECT COUNT(*) FROM deferred_calls")
    fun observeCount(): Flow<Int>

    @Query("SELECT `key` FROM deferred_calls WHERE `key` LIKE 'task-to-project:%'")
    fun observeConversionKeys(): Flow<List<String>>

    @Query("SELECT EXISTS(SELECT 1 FROM deferred_calls WHERE `key` = :key)")
    fun observeExists(key: String): Flow<Boolean>

    /** Rend le nombre de lignes retirées : 0 quand l'appel est déjà parti. */
    @Query("DELETE FROM deferred_calls WHERE `key` = :key")
    suspend fun delete(key: String): Int

    @Query("UPDATE deferred_calls SET attempts = attempts + 1, lastError = :message WHERE `key` = :key")
    suspend fun markFailed(key: String, message: String)
}

@Dao
interface SyncMetaDao {
    @Query("SELECT value FROM sync_meta WHERE `key` = :key")
    suspend fun get(key: String): String?

    @Query("SELECT value FROM sync_meta WHERE `key` = :key")
    fun observe(key: String): Flow<String?>

    @Upsert
    suspend fun put(meta: SyncMetaEntity)

    @Query("DELETE FROM sync_meta WHERE `key` = :key")
    suspend fun delete(key: String)
}

data class CommentRow(
    @Embedded val comment: CommentEntity,
    val pendingSync: Boolean,
)

@Dao
interface CommentDao {
    @Transaction
    @Query(
        """SELECT comments.*, EXISTS(SELECT 1 FROM outbox WHERE outbox.entity = 'comment' AND outbox.uid = comments.uid) AS pendingSync
        FROM comments WHERE taskUid = :taskUid AND deletedAtRaw IS NULL AND EXISTS(SELECT 1 FROM tasks WHERE tasks.uid = comments.taskUid) ORDER BY createdAtRaw ASC, uid ASC""",
    )
    fun observeForTask(taskUid: String): Flow<List<CommentRow>>

    @Query("SELECT * FROM comments WHERE uid = :uid")
    suspend fun get(uid: String): CommentEntity?

    @Upsert
    suspend fun upsert(comment: CommentEntity)

    @Query("DELETE FROM comments WHERE uid = :uid")
    suspend fun delete(uid: String)

    @Query("DELETE FROM comments WHERE uid NOT IN (SELECT uid FROM outbox WHERE entity = 'comment')")
    suspend fun deleteSynced()
}
