package ch.nicolab.cadence.data.local.entities

import androidx.room.Entity
import androidx.room.PrimaryKey

/** Règle locale étiquette -> types de séance ; l'étiquette vit dans la base des tâches, sans clé étrangère. */
@Entity(tableName = "health_connect_task_rules")
data class HealthConnectTaskRuleEntity(
    @PrimaryKey val tagUid: String,
    val exerciseTypes: String,
    val dataOriginPackage: String? = null,
    val enabled: Boolean = true,
)

/** Tâche cochée par une séance un jour donné : tombstone, jamais rejoué. Données locales, hors sauvegarde. */
@Entity(tableName = "health_connect_task_completions", primaryKeys = ["taskUid", "day"])
data class HealthConnectTaskCompletionEntity(
    val taskUid: String,
    val day: String,
    val recordId: String,
)
