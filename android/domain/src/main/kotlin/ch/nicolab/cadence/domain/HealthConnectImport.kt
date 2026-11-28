package ch.nicolab.cadence.domain

import java.nio.charset.StandardCharsets
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.util.UUID

/** Règle locale qui relie une habitude de durée à des séances Health Connect. */
data class HealthConnectRule(
    val habitId: String,
    val exerciseTypes: Set<Int>,
    val dataOriginPackage: String? = null,
    val enabled: Boolean = true,
) {
    init {
        require(habitId.isNotBlank()) { "Habit id cannot be blank" }
        require(exerciseTypes.isNotEmpty()) { "At least one exercise type is required" }
        require(dataOriginPackage == null || dataOriginPackage.isNotBlank()) { "Data origin cannot be blank" }
    }
}

/** Séance minimale lue depuis Health Connect, sans dépendance Android dans le domaine. */
data class HealthConnectSession(
    val recordId: String,
    val exerciseType: Int,
    val dataOriginPackage: String,
    val startTime: Instant,
    val endTime: Instant,
    val observedZoneId: ZoneId,
) {
    init {
        require(recordId.isNotBlank()) { "Record id cannot be blank" }
        require(dataOriginPackage.isNotBlank()) { "Data origin cannot be blank" }
    }
}

enum class HealthConnectImportState {
    IMPORTED,
    IGNORED,
    DETACHED,
}

data class HealthConnectImportKey(
    val recordId: String,
    val habitId: String,
    val state: HealthConnectImportState,
)

data class PlannedHealthConnectEntry(
    val recordId: String,
    val habitId: String,
    val entryId: String,
    val dataOriginPackage: String,
    val occurredAt: Instant,
    val localDate: LocalDate,
    val observedZoneId: ZoneId,
    val valueSeconds: Long,
)

/** Produit seulement les nouvelles saisies; tout état déjà connu constitue un tombstone. */
object HealthConnectImportPlanner {
    fun plan(
        rules: List<HealthConnectRule>,
        sessions: List<HealthConnectSession>,
        knownImports: Set<HealthConnectImportKey>,
    ): List<PlannedHealthConnectEntry> {
        val known = knownImports.mapTo(mutableSetOf()) { it.recordId to it.habitId }
        val planned = mutableListOf<PlannedHealthConnectEntry>()

        sessions.forEach { session ->
            val seconds = Duration.between(session.startTime, session.endTime).seconds
            if (seconds <= 0L) return@forEach

            rules.asSequence()
                .filter(HealthConnectRule::enabled)
                .filter { session.exerciseType in it.exerciseTypes }
                .filter { it.dataOriginPackage == null || it.dataOriginPackage == session.dataOriginPackage }
                .forEach { rule ->
                    val key = session.recordId to rule.habitId
                    if (!known.add(key)) return@forEach
                    planned += PlannedHealthConnectEntry(
                        recordId = session.recordId,
                        habitId = rule.habitId,
                        entryId = entryId(rule.habitId, session.recordId),
                        dataOriginPackage = session.dataOriginPackage,
                        occurredAt = session.startTime,
                        localDate = session.startTime.atZone(session.observedZoneId).toLocalDate(),
                        observedZoneId = session.observedZoneId,
                        valueSeconds = seconds,
                    )
                }
        }
        return planned
    }

    fun entryId(habitId: String, recordId: String): String = "hc-${UUID.nameUUIDFromBytes(
        "health-connect|$habitId|$recordId".toByteArray(StandardCharsets.UTF_8),
    )}"
}

/** Valeur d'une séance pour une habitude : la durée, ou une coche par jour pour une habitude binaire. */
object HealthConnectEntryValue {
    fun of(goalType: GoalType, targetMinor: Long, seconds: Long, loggedThatDay: Boolean): Long? = when (goalType) {
        GoalType.DURATION -> seconds
        GoalType.BINARY -> if (loggedThatDay) null else targetMinor.coerceAtLeast(1)
        else -> null
    }
}

/** Règle locale : une séance de ces types coche les tâches ouvertes de l'étiquette dues ce jour-là. */
data class HealthConnectTaskRule(
    val tagUid: String,
    val exerciseTypes: Set<Int>,
    val dataOriginPackage: String? = null,
    val enabled: Boolean = true,
) {
    init {
        require(tagUid.isNotBlank()) { "Tag uid cannot be blank" }
        require(exerciseTypes.isNotEmpty()) { "At least one exercise type is required" }
        require(dataOriginPackage == null || dataOriginPackage.isNotBlank()) { "Data origin cannot be blank" }
    }
}

/** Tâche ouverte vue par le planificateur, sans dépendance au module des tâches. */
data class HealthConnectTaskCandidate(
    val uid: String,
    val tagUids: Set<String>,
    val dueDay: LocalDate?,
)

/** Une séance qui a coché une tâche un jour donné : sert aussi de tombstone, ce jour n'est jamais rejoué. */
data class PlannedTaskCompletion(
    val recordId: String,
    val taskUid: String,
    val day: LocalDate,
)

object HealthConnectTaskPlanner {
    /** Au plus une coche par tâche et par jour : la première séance suffit, une tâche rouverte le reste. */
    fun plan(
        rules: List<HealthConnectTaskRule>,
        sessions: List<HealthConnectSession>,
        tasks: List<HealthConnectTaskCandidate>,
        known: Set<PlannedTaskCompletion>,
    ): List<PlannedTaskCompletion> {
        val handled = known.mapTo(mutableSetOf()) { it.taskUid to it.day }
        val active = rules.filter(HealthConnectTaskRule::enabled)
        val planned = mutableListOf<PlannedTaskCompletion>()
        sessions.sortedBy(HealthConnectSession::startTime).forEach { session ->
            val date = session.startTime.atZone(session.observedZoneId).toLocalDate()
            val tags = active
                .filter { session.exerciseType in it.exerciseTypes }
                .filter { it.dataOriginPackage == null || it.dataOriginPackage == session.dataOriginPackage }
                .mapTo(mutableSetOf(), HealthConnectTaskRule::tagUid)
            if (tags.isEmpty()) return@forEach
            tasks.filter { it.dueDay == date && it.tagUids.any(tags::contains) }
                .filter { handled.add(it.uid to date) }
                .forEach { task -> planned += PlannedTaskCompletion(session.recordId, task.uid, date) }
        }
        return planned
    }
}
