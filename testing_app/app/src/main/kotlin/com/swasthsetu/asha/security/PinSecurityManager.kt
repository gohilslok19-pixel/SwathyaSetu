package com.swasthsetu.asha.security

import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Base64
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

data class StoredPinHash(
  val saltBase64: String,
  val hashBase64: String,
)

data class LockoutState(
  val failedAttempts: Int = 0,
  val lockedUntilEpochMs: Long = 0L,
)

sealed interface PinVerificationResult {
  data object Success : PinVerificationResult

  data class Invalid(
    val failedAttempts: Int,
    val attemptsRemaining: Int,
    val nextState: LockoutState,
  ) : PinVerificationResult

  data class Locked(
    val lockedUntilEpochMs: Long,
    val remainingSeconds: Long,
    val nextState: LockoutState,
  ) : PinVerificationResult
}

/**
 * Cryptographic 4-digit offline PIN manager. Never stores or compares plaintext PINs; uses PBKDF2
 * with random salt, constant-time equality, 5-attempt lockout, and inactivity auto-lock timing.
 */
class PinSecurityManager(
  private val nowEpochMs: () -> Long = { System.currentTimeMillis() },
) {
  companion object {
    const val PIN_LENGTH = 4
    const val MAX_ATTEMPTS = 5
    const val LOCKOUT_DURATION_MS = 15 * 60 * 1000L
    const val DEFAULT_INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000L
    private const val ITERATIONS = 10_000
    private const val KEY_LENGTH_BITS = 256
    private const val SALT_BYTES = 16
  }

  fun isValidPinFormat(pin: String): Boolean =
    pin.length == PIN_LENGTH && pin.all { it in '0'..'9' }

  fun hashPin(pin: String): StoredPinHash {
    require(isValidPinFormat(pin)) { "PIN must be exactly $PIN_LENGTH numeric digits." }
    val salt = ByteArray(SALT_BYTES)
    SecureRandom().nextBytes(salt)
    val digest = deriveKey(pin, salt)
    return StoredPinHash(
      saltBase64 = Base64.getEncoder().encodeToString(salt),
      hashBase64 = Base64.getEncoder().encodeToString(digest),
    )
  }

  fun verifyPin(
    pin: String,
    stored: StoredPinHash,
    state: LockoutState,
  ): PinVerificationResult {
    val now = nowEpochMs()
    if (state.lockedUntilEpochMs > now) {
      val remainingSec = ((state.lockedUntilEpochMs - now + 999L) / 1000L).coerceAtLeast(1L)
      return PinVerificationResult.Locked(
        lockedUntilEpochMs = state.lockedUntilEpochMs,
        remainingSeconds = remainingSec,
        nextState = state,
      )
    }

    // Clear expired lockout automatically before evaluating new attempt
    val effectiveFailed = if (state.lockedUntilEpochMs > 0L && state.lockedUntilEpochMs <= now) 0 else state.failedAttempts

    val matches =
      if (!isValidPinFormat(pin)) {
        false
      } else {
        val salt = Base64.getDecoder().decode(stored.saltBase64)
        val expected = Base64.getDecoder().decode(stored.hashBase64)
        val actual = deriveKey(pin, salt)
        MessageDigest.isEqual(expected, actual)
      }

    if (matches) {
      return PinVerificationResult.Success
    }

    val nextFailed = effectiveFailed + 1
    if (nextFailed >= MAX_ATTEMPTS) {
      val lockUntil = now + LOCKOUT_DURATION_MS
      val nextState = LockoutState(failedAttempts = nextFailed, lockedUntilEpochMs = lockUntil)
      return PinVerificationResult.Locked(
        lockedUntilEpochMs = lockUntil,
        remainingSeconds = LOCKOUT_DURATION_MS / 1000L,
        nextState = nextState,
      )
    }

    val nextState = LockoutState(failedAttempts = nextFailed, lockedUntilEpochMs = 0L)
    return PinVerificationResult.Invalid(
      failedAttempts = nextFailed,
      attemptsRemaining = MAX_ATTEMPTS - nextFailed,
      nextState = nextState,
    )
  }

  fun shouldAutoLock(
    lastActiveEpochMs: Long,
    inactivityTimeoutMs: Long = DEFAULT_INACTIVITY_TIMEOUT_MS,
  ): Boolean {
    if (lastActiveEpochMs <= 0L) return true
    return (nowEpochMs() - lastActiveEpochMs) >= inactivityTimeoutMs
  }

  private fun deriveKey(pin: String, salt: ByteArray): ByteArray {
    val spec = PBEKeySpec(pin.toCharArray(), salt, ITERATIONS, KEY_LENGTH_BITS)
    val factory = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
    return factory.generateSecret(spec).encoded
  }
}
