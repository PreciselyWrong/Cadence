package ch.nicolab.cadence

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import ch.nicolab.cadence.designsystem.theme.Space
import ch.nicolab.cadence.designsystem.theme.cadence
import ch.nicolab.cadence.domain.GoalType
import ch.nicolab.cadence.domain.HabitGoal
import ch.nicolab.cadence.domain.HabitInsights
import ch.nicolab.cadence.domain.HabitInsightsCalculator
import ch.nicolab.cadence.domain.TimeSlot
import ch.nicolab.cadence.ui.HabitFormatter
import ch.nicolab.cadence.ui.HabitLabels
import kotlin.math.roundToInt

/**
 * Ce que les saisies disent réellement. Rien ne s'affiche tant que l'échantillon ne
 * porte pas la conclusion : une tendance absente vaut mieux qu'une tendance inventée.
 */
@Composable
fun HabitInsightsPanel(
    insights: HabitInsights,
    goal: HabitGoal,
    modifier: Modifier = Modifier,
) {
    val palette = cadence
    val bestDay = insights.bestDay
    val bestSlot = insights.bestSlot
    val comparison = insights.monthComparison

    Column(modifier) {
        Text(stringResource(R.string.insights_title), style = MaterialTheme.typography.labelMedium, color = palette.outline)
        Spacer(Modifier.height(Space.md))

        if (bestDay != null) {
            InsightLine(
                stringResource(R.string.insights_best_day),
                stringResource(HabitLabels.day(bestDay.day)),
                if (goal.goalType == GoalType.BINARY) {
                    stringResource(
                        R.string.insights_best_day_binary_detail,
                        (bestDay.activeShare * 100).roundToInt(),
                        (bestDay.overallActiveShare * 100).roundToInt(),
                    )
                } else {
                    stringResource(
                        R.string.insights_best_day_detail,
                        HabitFormatter.formatValue(bestDay.averageMinor, goal.goalType, goal.unit),
                        HabitFormatter.formatValue(bestDay.overallAverageMinor, goal.goalType, goal.unit),
                    )
                },
            )
        } else {
            InsightAbsentLine(
                stringResource(R.string.insights_best_day),
                stringResource(if (insights.observedEntryCount < HabitInsightsCalculator.MIN_ENTRIES) R.string.insights_best_day_insufficient else R.string.insights_best_day_none),
            )
        }

        if (bestSlot != null) {
            InsightLine(
                stringResource(R.string.insights_best_slot),
                stringResource(slotLabel(bestSlot.slot)),
                stringResource(R.string.insights_best_slot_detail, (bestSlot.share * 100).roundToInt(), bestSlot.entryCount),
            )
        } else {
            InsightAbsentLine(
                stringResource(R.string.insights_best_slot),
                stringResource(if (insights.observedEntryCount < HabitInsightsCalculator.MIN_ENTRIES) R.string.insights_best_slot_insufficient else R.string.insights_best_slot_none),
            )
        }

        if (comparison != null) {
            Spacer(Modifier.height(Space.xs))
            Text(stringResource(R.string.insights_month_title), style = MaterialTheme.typography.labelMedium, color = palette.outline)
            Spacer(Modifier.height(Space.sm))
            MonthRow(
                stringResource(R.string.insights_month_quantity),
                HabitFormatter.formatValue(comparison.current.quantityMinor, goal.goalType, goal.unit),
                delta(comparison.current.quantityMinor, comparison.previous.quantityMinor),
            )
            MonthRow(
                stringResource(R.string.insights_month_regularity),
                stringResource(R.string.insights_percent, (comparison.current.regularity * 100).roundToInt()),
                delta(
                    (comparison.current.regularity * 100).roundToInt().toLong(),
                    (comparison.previous.regularity * 100).roundToInt().toLong(),
                ),
            )
            if (goal.goalType != GoalType.BINARY) {
                comparison.current.minimumDays?.let { current ->
                    MonthRow(
                        stringResource(R.string.insights_month_minimum),
                        stringResource(R.string.insights_days, current),
                        delta(current.toLong(), comparison.previous.minimumDays?.toLong() ?: 0L),
                    )
                }
            }
            comparison.current.idealDays?.let { current ->
                MonthRow(
                    stringResource(R.string.insights_month_ideal),
                    stringResource(R.string.insights_days, current),
                    delta(current.toLong(), comparison.previous.idealDays?.toLong() ?: 0L),
                )
            }
            Spacer(Modifier.height(Space.xs))
            Text(
                stringResource(R.string.insights_month_scope, comparison.current.consideredDays),
                style = MaterialTheme.typography.labelMedium,
                color = palette.outline,
            )
        } else {
            InsightAbsentLine(
                stringResource(R.string.insights_month_title),
                stringResource(R.string.insights_month_insufficient),
            )
        }
    }
}

@Composable
private fun InsightAbsentLine(label: String, reason: String) {
    val palette = cadence
    Column(Modifier.fillMaxWidth().padding(bottom = Space.md)) {
        Text(label, style = MaterialTheme.typography.bodySmall, color = palette.onSurfaceVariant)
        Text(reason, style = MaterialTheme.typography.labelMedium, color = palette.outline)
    }
}

@Composable
private fun InsightLine(label: String, value: String, detail: String) {
    val palette = cadence
    Column(Modifier.fillMaxWidth().padding(bottom = Space.md)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(label, style = MaterialTheme.typography.bodySmall, color = palette.onSurfaceVariant)
            Text(value, style = MaterialTheme.typography.titleSmall, color = palette.success)
        }
        Text(detail, style = MaterialTheme.typography.labelMedium, color = palette.outline)
    }
}

@Composable
private fun MonthRow(label: String, value: String, delta: MonthDelta) {
    val palette = cadence
    Row(Modifier.fillMaxWidth().padding(vertical = Space.xs), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, style = MaterialTheme.typography.bodySmall, color = palette.onSurfaceVariant)
        Row(horizontalArrangement = Arrangement.spacedBy(Space.sm)) {
            Text(value, style = MaterialTheme.typography.titleSmall, color = palette.onSurface)
            Text(
                delta.text,
                style = MaterialTheme.typography.titleSmall,
                color = when {
                    delta.value > 0 -> palette.success
                    delta.value < 0 -> palette.onSurfaceVariant
                    else -> palette.outline
                },
            )
        }
    }
}

private data class MonthDelta(val value: Long, val text: String)

private fun delta(current: Long, previous: Long): MonthDelta {
    val difference = current - previous
    val text = when {
        difference > 0 -> "+$difference"
        difference < 0 -> "$difference"
        else -> "="
    }
    return MonthDelta(difference, text)
}

private fun slotLabel(slot: TimeSlot): Int = when (slot) {
    TimeSlot.MORNING -> R.string.insights_slot_morning
    TimeSlot.MIDDAY -> R.string.insights_slot_midday
    TimeSlot.AFTERNOON -> R.string.insights_slot_afternoon
    TimeSlot.EVENING -> R.string.insights_slot_evening
    TimeSlot.NIGHT -> R.string.insights_slot_night
}
