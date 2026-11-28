package ch.nicolab.cadence.domain

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

/**
 * Une séance Health Connect coche une tâche ouverte de l'étiquette choisie, due le jour
 * de la séance, une seule fois : un état connu (tâche rouverte à la main) n'est jamais rejoué.
 */
class HealthConnectTaskPlannerTest {
    private val zone = ZoneId.of("Europe/Zurich")
    private val day = LocalDate.of(2026, 11, 28)

    private fun session(id: String, type: Int = 56, source: String = "com.strava", date: LocalDate = day) = HealthConnectSession(
        recordId = id,
        exerciseType = type,
        dataOriginPackage = source,
        startTime = date.atTime(15, 0).atZone(zone).toInstant(),
        endTime = date.atTime(16, 0).atZone(zone).toInstant(),
        observedZoneId = zone,
    )

    private val rule = HealthConnectTaskRule(tagUid = "sport", exerciseTypes = setOf(56))

    @Test
    fun `a matching session completes the open task due that day`() {
        val planned = HealthConnectTaskPlanner.plan(
            listOf(rule),
            listOf(session("r1")),
            listOf(HealthConnectTaskCandidate("t1", setOf("sport"), day)),
            emptySet(),
        )
        assertEquals(listOf(PlannedTaskCompletion("r1", "t1", day)), planned)
    }

    @Test
    fun `no completion for another day, another tag, another type or another source`() {
        val sourceRule = rule.copy(dataOriginPackage = "com.garmin")
        val tasks = listOf(
            HealthConnectTaskCandidate("tomorrow", setOf("sport"), day.plusDays(1)),
            HealthConnectTaskCandidate("other-tag", setOf("work"), day),
            HealthConnectTaskCandidate("undated", setOf("sport"), null),
        )
        assertEquals(emptyList<PlannedTaskCompletion>(), HealthConnectTaskPlanner.plan(listOf(rule), listOf(session("r1")), tasks, emptySet()))
        val due = listOf(HealthConnectTaskCandidate("t1", setOf("sport"), day))
        assertEquals(emptyList<PlannedTaskCompletion>(), HealthConnectTaskPlanner.plan(listOf(rule), listOf(session("r1", type = 79)), due, emptySet()))
        assertEquals(emptyList<PlannedTaskCompletion>(), HealthConnectTaskPlanner.plan(listOf(sourceRule), listOf(session("r1")), due, emptySet()))
        assertEquals(emptyList<PlannedTaskCompletion>(), HealthConnectTaskPlanner.plan(listOf(rule.copy(enabled = false)), listOf(session("r1")), due, emptySet()))
    }

    @Test
    fun `two sessions the same day complete the task once`() {
        val planned = HealthConnectTaskPlanner.plan(
            listOf(rule),
            listOf(session("r1"), session("r2")),
            listOf(HealthConnectTaskCandidate("t1", setOf("sport"), day)),
            emptySet(),
        )
        assertEquals(listOf(PlannedTaskCompletion("r1", "t1", day)), planned)
    }

    @Test
    fun `a task reopened by hand stays open for the rest of that day`() {
        val planned = HealthConnectTaskPlanner.plan(
            listOf(rule),
            listOf(session("r1"), session("r2")),
            listOf(HealthConnectTaskCandidate("t1", setOf("sport"), day)),
            setOf(PlannedTaskCompletion("r1", "t1", day)),
        )
        assertEquals(emptyList<PlannedTaskCompletion>(), planned)
    }

    @Test
    fun `binary habits take their target once per day, duration habits take the seconds`() {
        assertEquals(1L, HealthConnectEntryValue.of(GoalType.BINARY, targetMinor = 1, seconds = 3600, loggedThatDay = false))
        assertNull(HealthConnectEntryValue.of(GoalType.BINARY, targetMinor = 1, seconds = 3600, loggedThatDay = true))
        assertEquals(3600L, HealthConnectEntryValue.of(GoalType.DURATION, targetMinor = 1800, seconds = 3600, loggedThatDay = true))
        assertNull(HealthConnectEntryValue.of(GoalType.COUNT, targetMinor = 10, seconds = 3600, loggedThatDay = false))
    }
}
