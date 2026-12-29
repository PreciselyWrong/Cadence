package ch.nicolab.cadence.tasks.data

import android.content.Context
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import org.junit.After
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class LargeTaskListReadTest {
    private val context = ApplicationProvider.getApplicationContext<Context>()
    private lateinit var database: TududiDatabase

    @Before
    fun setUp() {
        database = Room.databaseBuilder(context, TududiDatabase::class.java, "large.db")
            .setJournalMode(RoomDatabase.JournalMode.WRITE_AHEAD_LOGGING)
            .build()
    }

    @After
    fun tearDown() {
        database.close()
        context.deleteDatabase("large.db")
    }

    private fun task(i: Int) = WireCodec.taskFromWire(
        Json.parseToJsonElement("""{"uid":"t$i","name":"T$i","note":"${"x".repeat(1100)}"}""").jsonObject,
    )

    /**
     * Une liste de plus de 2 Mo se lit en plusieurs fenêtres : sans transaction, une écriture entre deux
     * fenêtres fait échouer la lecture (« Couldn't read row »), et l'app plante.
     */
    private fun readWhile(write: suspend (Int) -> Unit) = runBlocking(Dispatchers.IO) {
        repeat(TASKS) { database.taskDao().upsert(task(it)) }
        val writer = launch { var n = 0; while (isActive) write(n++) }
        val end = System.nanoTime() + READ_NANOS
        while (System.nanoTime() < end) database.taskDao().observeTopLevel().first()
        writer.cancel()
    }

    @Test
    fun readsTheListWhileATaskIsRemovedAndAdded() = readWhile {
        database.taskDao().delete("t5")
        database.taskDao().upsert(task(5))
    }

    @Test
    fun readsTheListWhileAFullSyncRefillsIt() = readWhile { n ->
        if (n % TASKS == 0) database.taskDao().deleteSynced()
        database.taskDao().upsert(task(n % TASKS))
    }

    private companion object {
        const val TASKS = 1311
        const val READ_NANOS = 4_000_000_000L
    }
}
