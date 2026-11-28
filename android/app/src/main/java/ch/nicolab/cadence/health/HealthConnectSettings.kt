package ch.nicolab.cadence.health

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.res.pluralStringResource
import ch.nicolab.cadence.tasks.model.TagItem
import ch.nicolab.cadence.domain.HealthConnectTaskRule
import ch.nicolab.cadence.HabitCardState
import ch.nicolab.cadence.HealthConnectSourceOption
import ch.nicolab.cadence.HealthConnectUiState
import ch.nicolab.cadence.R
import ch.nicolab.cadence.designsystem.components.CadenceSheet
import ch.nicolab.cadence.designsystem.components.ChoiceChip
import ch.nicolab.cadence.designsystem.components.ErrorText
import ch.nicolab.cadence.designsystem.components.Panel
import ch.nicolab.cadence.designsystem.components.PrimaryAction
import ch.nicolab.cadence.designsystem.components.SecondaryAction
import ch.nicolab.cadence.designsystem.components.TertiaryAction
import ch.nicolab.cadence.designsystem.components.ToggleRow
import ch.nicolab.cadence.designsystem.theme.Size
import ch.nicolab.cadence.designsystem.theme.Space
import ch.nicolab.cadence.designsystem.theme.cadence
import ch.nicolab.cadence.domain.HealthConnectRule

@Composable
fun HealthConnectSettingsPanel(
    state: HealthConnectUiState,
    hasDurationHabits: Boolean,
    connect: () -> Unit,
    sync: () -> Unit,
    setEnabled: (Boolean) -> Unit,
    manageAccess: () -> Unit,
    configure: () -> Unit,
) {
    val palette = cadence
    Panel {
        Text(stringResource(R.string.health_connect_summary), style = MaterialTheme.typography.bodyLarge, color = palette.onSurface)
        Spacer(Modifier.height(Space.xs))
        val status = when {
            state.availability == HealthConnectAvailability.UNAVAILABLE -> R.string.health_connect_unavailable
            state.availability == HealthConnectAvailability.UPDATE_REQUIRED -> R.string.health_connect_update_required
            !state.permissionGranted -> R.string.health_connect_permission_needed
            state.syncEnabled -> R.string.health_connect_connected
            else -> R.string.health_connect_paused
        }
        Text(stringResource(status), style = MaterialTheme.typography.bodySmall, color = palette.onSurfaceVariant)
        when {
            state.failed -> {
                Spacer(Modifier.height(Space.sm))
                ErrorText(stringResource(R.string.health_connect_sync_failed))
            }
            state.lastImportedCount != null && state.permissionGranted -> {
                Spacer(Modifier.height(Space.sm))
                val imported = when (state.lastImportedCount) {
                    0 -> stringResource(R.string.health_connect_sync_result_zero)
                    1 -> stringResource(R.string.health_connect_sync_result_one)
                    else -> stringResource(R.string.health_connect_sync_result_many, state.lastImportedCount)
                }
                val resultText = if (state.lastCompletedTaskCount > 0) {
                    imported + " · " + pluralStringResource(R.plurals.health_connect_sync_tasks, state.lastCompletedTaskCount, state.lastCompletedTaskCount)
                } else imported
                Text(
                    resultText,
                    style = MaterialTheme.typography.bodySmall,
                    color = palette.success,
                )
            }
        }
        Spacer(Modifier.height(Space.lg))
        when {
            state.availability != HealthConnectAvailability.AVAILABLE -> Unit
            !state.permissionGranted -> PrimaryAction(stringResource(R.string.health_connect_connect), Modifier.fillMaxWidth(), onClick = connect)
            else -> {
                PrimaryAction(
                    stringResource(if (state.syncing) R.string.health_connect_syncing else R.string.health_connect_sync),
                    Modifier.fillMaxWidth(),
                    enabled = state.syncEnabled && !state.syncing,
                    onClick = sync,
                )
                Spacer(Modifier.height(Space.sm))
                if (hasDurationHabits) {
                    SecondaryAction(stringResource(R.string.health_connect_configure), Modifier.fillMaxWidth(), onClick = configure)
                    Spacer(Modifier.height(Space.sm))
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Space.sm)) {
                    SecondaryAction(
                        stringResource(if (state.syncEnabled) R.string.health_connect_pause else R.string.health_connect_resume),
                        Modifier.weight(1f),
                    ) { setEnabled(!state.syncEnabled) }
                    SecondaryAction(stringResource(R.string.health_connect_manage), Modifier.weight(1f), onClick = manageAccess)
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class, ExperimentalMaterial3Api::class)
@Composable
fun HealthConnectRulesSheet(
    habits: List<HabitCardState>,
    rules: List<HealthConnectRule>,
    tags: List<TagItem>,
    taskRules: List<HealthConnectTaskRule>,
    sources: List<HealthConnectSourceOption>,
    dismiss: () -> Unit,
    save: (HealthConnectRule) -> Unit,
    delete: (String) -> Unit,
    saveTaskRule: (HealthConnectTaskRule) -> Unit,
    deleteTaskRule: (String) -> Unit,
) {
    var selectedHabitId by rememberSaveable { mutableStateOf<String?>(null) }
    var selectedTagUid by rememberSaveable { mutableStateOf<String?>(null) }
    val habit = habits.firstOrNull { it.stored.id == selectedHabitId }
    val tag = tags.firstOrNull { it.uid == selectedTagUid }
    val back = { selectedHabitId = null; selectedTagUid = null }
    CadenceSheet(
        title = habit?.stored?.name ?: tag?.let { "#${it.name}" } ?: stringResource(R.string.health_connect_rules_title),
        subtitle = stringResource(R.string.health_connect_rules_subtitle),
        dismiss = dismiss,
    ) {
        when {
            habit != null -> {
                val existing = rules.firstOrNull { it.habitId == habit.stored.id }
                HealthConnectRuleEditor(
                    key = habit.stored.id,
                    existing = existing?.let { RuleChoice(it.exerciseTypes, it.dataOriginPackage, it.enabled) },
                    sources = sources,
                    back = back,
                    save = { choice -> save(HealthConnectRule(habit.stored.id, choice.types, choice.source, choice.enabled)); back() },
                    delete = existing?.let { { delete(it.habitId); back() } },
                )
            }
            tag != null -> {
                val existing = taskRules.firstOrNull { it.tagUid == tag.uid }
                HealthConnectRuleEditor(
                    key = tag.uid,
                    existing = existing?.let { RuleChoice(it.exerciseTypes, it.dataOriginPackage, it.enabled) },
                    sources = sources,
                    back = back,
                    save = { choice -> saveTaskRule(HealthConnectTaskRule(tag.uid, choice.types, choice.source, choice.enabled)); back() },
                    delete = existing?.let { { deleteTaskRule(it.tagUid); back() } },
                )
            }
            else -> Column(
                Modifier.fillMaxWidth().heightIn(max = Size.sheetContent).verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(Space.md),
            ) {
                Text(stringResource(R.string.health_connect_rules_habits), style = MaterialTheme.typography.labelLarge, color = cadence.onSurfaceVariant)
                if (habits.isEmpty()) {
                    Text(stringResource(R.string.health_connect_no_duration_habit), color = cadence.onSurfaceVariant)
                }
                habits.forEach { item ->
                    RuleRow(item.stored.name, rules.firstOrNull { it.habitId == item.stored.id }?.exerciseTypes?.size) {
                        selectedHabitId = item.stored.id
                    }
                }
                Spacer(Modifier.height(Space.sm))
                Text(stringResource(R.string.health_connect_rules_tasks), style = MaterialTheme.typography.labelLarge, color = cadence.onSurfaceVariant)
                Text(stringResource(R.string.health_connect_rules_tasks_hint), style = MaterialTheme.typography.bodySmall, color = cadence.onSurfaceVariant)
                val ruled = taskRules.mapNotNull { rule -> tags.firstOrNull { it.uid == rule.tagUid }?.let { it to rule } }
                ruled.forEach { (item, rule) ->
                    RuleRow("#${item.name}", rule.exerciseTypes.size) { selectedTagUid = item.uid }
                }
                val others = tags.filter { item -> taskRules.none { it.tagUid == item.uid } }.sortedBy { it.name.lowercase() }
                if (others.isNotEmpty()) {
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(Space.sm), verticalArrangement = Arrangement.spacedBy(Space.sm)) {
                        others.forEach { item -> ChoiceChip("#${item.name}", false) { selectedTagUid = item.uid } }
                    }
                }
            }
        }
    }
}

@Composable
private fun RuleRow(name: String, typeCount: Int?, edit: () -> Unit) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Space.md)) {
        Column(Modifier.weight(1f)) {
            Text(name, style = MaterialTheme.typography.titleMedium, color = cadence.onSurface)
            Text(
                typeCount?.let { pluralStringResource(R.plurals.health_connect_rule_types_count, it, it) }
                    ?: stringResource(R.string.health_connect_rule_none),
                style = MaterialTheme.typography.bodySmall,
                color = cadence.onSurfaceVariant,
            )
        }
        SecondaryAction(stringResource(R.string.health_connect_rule_edit), onClick = edit)
    }
}

private data class RuleChoice(val types: Set<Int>, val source: String?, val enabled: Boolean)

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ColumnScope.HealthConnectRuleEditor(
    key: String,
    existing: RuleChoice?,
    sources: List<HealthConnectSourceOption>,
    back: () -> Unit,
    save: (RuleChoice) -> Unit,
    delete: (() -> Unit)?,
) {
    var enabled by remember(key, existing) { mutableStateOf(existing?.enabled ?: true) }
    var selectedTypes by remember(key, existing) { mutableStateOf(existing?.types ?: emptySet()) }
    var source by remember(key, existing) { mutableStateOf(existing?.source) }
    var attempted by remember(key) { mutableStateOf(false) }
    val sourceChoices = remember(sources, existing) {
        val currentPackage = existing?.source
        if (currentPackage != null && sources.none { it.packageName == currentPackage }) {
            sources + HealthConnectSourceOption(currentPackage, currentPackage)
        } else sources
    }

    // Les types défilent, les boutons restent visibles sous la liste.
    Column(
        Modifier.fillMaxWidth().weight(1f, fill = false).heightIn(max = Size.sheetContent).verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(Space.lg),
    ) {
        ToggleRow(stringResource(R.string.health_connect_rule_enabled), enabled) { enabled = it }
        Text(stringResource(R.string.health_connect_rule_types), style = MaterialTheme.typography.labelLarge, color = cadence.onSurfaceVariant)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(Space.sm), verticalArrangement = Arrangement.spacedBy(Space.sm)) {
            HealthExerciseCatalog.types.forEach { type ->
                ChoiceChip(stringResource(type.label), type.value in selectedTypes) {
                    selectedTypes = if (type.value in selectedTypes) selectedTypes - type.value else selectedTypes + type.value
                }
            }
        }
        if (attempted && selectedTypes.isEmpty()) ErrorText(stringResource(R.string.health_connect_rule_choose_type))
        Text(stringResource(R.string.health_connect_rule_source), style = MaterialTheme.typography.labelLarge, color = cadence.onSurfaceVariant)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(Space.sm), verticalArrangement = Arrangement.spacedBy(Space.sm)) {
            ChoiceChip(stringResource(R.string.health_connect_rule_all_sources), source == null) { source = null }
            sourceChoices.forEach { option ->
                ChoiceChip(
                    option.label,
                    source == option.packageName,
                ) { source = option.packageName }
            }
        }
    }
    Spacer(Modifier.height(Space.lg))
    PrimaryAction(stringResource(R.string.health_connect_rule_save), Modifier.fillMaxWidth()) {
        attempted = true
        if (selectedTypes.isNotEmpty()) save(RuleChoice(selectedTypes, source, enabled))
    }
    Spacer(Modifier.height(Space.xs))
    delete?.let {
        TertiaryAction(stringResource(R.string.health_connect_rule_delete), Modifier.fillMaxWidth(), tint = cadence.error, onClick = it)
    }
    TertiaryAction(stringResource(R.string.form_btn_cancel), Modifier.fillMaxWidth(), onClick = back)
}
