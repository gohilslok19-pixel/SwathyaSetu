package com.swasthsetu.asha

import com.swasthsetu.asha.ui.components.BRAND_SPLASH_TIMELINE_MS
import com.swasthsetu.asha.ui.components.computeEmblemRevealState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class SwasthyaSetuBrandingTest {

  @Test
  fun phase1_seedDotAppearsBeforeSnakesStartClimbing() {
    val tSeed = computeEmblemRevealState(90f)
    assertTrue(tSeed.seedOpacity > 0.3f)
    assertEquals(0f, tSeed.snakeOpacity, 0.0001f)
    assertEquals(0f, tSeed.staffOpacity, 0.0001f)
    assertTrue(tSeed.wings.all { it.opacity == 0f })
  }

  @Test
  fun phase2and3_helixFinishesBeforeMedicalStaffDescends() {
    val tHelixEnd = computeEmblemRevealState(3080f)
    assertEquals(1f, tHelixEnd.snakeOpacity, 0.0001f)
    assertEquals(0f, tHelixEnd.staffOpacity, 0.0001f)
    assertTrue(tHelixEnd.staffY < -200f)

    val tStaffMid = computeEmblemRevealState(3550f)
    assertEquals(1f, tStaffMid.staffOpacity, 0.0001f)
    assertTrue(tStaffMid.staffY > -200f && tStaffMid.staffY < 0f)
    assertTrue(tStaffMid.wings.all { it.opacity == 0f })
  }

  @Test
  fun phase4through6_wingsUnfoldThenSettleAndRevealWordmark() {
    val tWings = computeEmblemRevealState(4300f)
    assertTrue(tWings.wings.all { it.opacity > 0.5f })
    assertEquals(0f, tWings.sWord, 0.0001f)

    val tEnd = computeEmblemRevealState(BRAND_SPLASH_TIMELINE_MS)
    assertEquals(0f, tEnd.seedOpacity, 0.0001f)
    assertEquals(1f, tEnd.snakeOpacity, 0.0001f)
    assertEquals(1f, tEnd.staffOpacity, 0.0001f)
    assertEquals(0f, tEnd.staffY, 0.01f)
    assertTrue(tEnd.wings.all { it.opacity == 1f && kotlin.math.abs(it.tx) < 0.01f && kotlin.math.abs(it.ty) < 0.01f })
    assertEquals(1f, tEnd.assemblyScale, 0.0001f)
    assertEquals(1f, tEnd.sDiv, 0.0001f)
    assertEquals(1f, tEnd.sWord, 0.0001f)
    assertEquals(1f, tEnd.sTag, 0.0001f)
  }
}
