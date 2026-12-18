package com.swasthsetu.asha

import android.app.Application
import com.swasthsetu.asha.data.local.LocalDatabaseRepository
import com.swasthsetu.asha.data.local.SwasthSetuDbHelper
import com.swasthsetu.asha.data.sync.SyncCoordinator
import com.swasthsetu.asha.domain.risk.AgeAwareRiskEngine
import com.swasthsetu.asha.domain.risk.RiskEngine
import com.swasthsetu.asha.security.PinSecurityManager

class SwasthSetuApp : Application() {
  lateinit var dbHelper: SwasthSetuDbHelper
    private set
  lateinit var repository: LocalDatabaseRepository
    private set
  lateinit var riskEngine: RiskEngine
    private set
  lateinit var ageAwareRiskEngine: AgeAwareRiskEngine
    private set
  lateinit var pinSecurityManager: PinSecurityManager
    private set
  lateinit var syncCoordinator: SyncCoordinator
    private set

  override fun onCreate() {
    super.onCreate()
    dbHelper = SwasthSetuDbHelper(this)
    repository = LocalDatabaseRepository(this, dbHelper)
    val rulesJson = assets.open("risk-rules.json").bufferedReader().use { it.readText() }
    riskEngine = RiskEngine.fromJson(rulesJson)
    val ageRulesJson =
      assets.open("age-screening-rules.v1.json").bufferedReader().use { it.readText() }
    ageAwareRiskEngine = AgeAwareRiskEngine.fromJson(ageRulesJson)
    pinSecurityManager = PinSecurityManager()
    syncCoordinator = SyncCoordinator(repository)
  }
}
