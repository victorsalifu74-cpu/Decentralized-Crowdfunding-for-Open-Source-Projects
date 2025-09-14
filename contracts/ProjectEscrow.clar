(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-PROJECT-NOT-FOUND u101)
(define-constant ERR-MILESTONE-NOT-VERIFIED u102)
(define-constant ERR-INSUFFICIENT-FUNDS u103)
(define-constant ERR-INVALID-PROJECT-ID u104)
(define-constant ERR-INVALID-AMOUNT u105)
(define-constant ERR-INVALID-MILESTONE-ID u106)
(define-constant ERR-PROJECT-COMPLETED u107)
(define-constant ERR-PROJECT-CANCELLED u108)
(define-constant ERR-ALREADY-CONTRIBUTED u109)
(define-constant ERR-REFUND-NOT-ALLOWED u110)
(define-constant ERR-INVALID-RECIPIENT u111)
(define-constant ERR-INVALID-STATUS u112)
(define-constant ERR-MAX-CONTRIBUTIONS-EXCEEDED u113)
(define-constant ERR-INVALID-DEADLINE u114)
(define-constant ERR-DEADLINE-PASSED u115)
(define-constant ERR-INVALID-FEE-RATE u116)
(define-constant ERR-FEE-TRANSFER-FAILED u117)
(define-constant ERR-INVALID-OWNER u118)
(define-constant ERR-OWNER-ALREADY-SET u119)
(define-constant ERR-INVALID-VERIFIER u120)
(define-constant ERR-VERIFICATION-FAILED u121)
(define-constant ERR-INVALID-CONTRIBUTION-LIMIT u122)
(define-constant ERR-INVALID-RELEASE-PERCENT u123)
(define-constant ERR-PERCENTAGE-EXCEEDED u124)
(define-constant ERR-INVALID-CURRENCY u125)
(define-constant ERR-CURRENCY-MISMATCH u126)
(define-constant ERR-INVALID-LOCATION u127)
(define-constant ERR-LOCATION-MISMATCH u128)
(define-constant ERR-INVALID-GROUP-TYPE u129)
(define-constant ERR-GROUP-TYPE-MISMATCH u130)

(define-data-var owner principal tx-sender)
(define-data-var platform-fee-rate uint u5)
(define-data-var max-contributions-per-project uint u1000)
(define-data-var verifier-contract (optional principal) none)

(define-map projects
  uint
  {
    creator: principal,
    funding-goal: uint,
    current-funds: uint,
    milestone-count: uint,
    completed-milestones: uint,
    deadline: uint,
    status: uint,
    currency: (string-utf8 20),
    location: (string-utf8 100),
    group-type: (string-utf8 50)
  }
)

(define-map milestones
  { project-id: uint, milestone-id: uint }
  {
    description: (string-utf8 256),
    release-percent: uint,
    verified: bool,
    verifier: principal,
    proof-hash: (buff 32)
  }
)

(define-map contributions
  { project-id: uint, contributor: principal }
  {
    amount: uint,
    timestamp: uint,
    refunded: bool
  }
)

(define-map project-contributors
  uint
  (list 1000 principal)
)

(define-read-only (get-project (project-id uint))
  (map-get? projects project-id)
)

(define-read-only (get-milestone (project-id uint) (milestone-id uint))
  (map-get? milestones { project-id: project-id, milestone-id: milestone-id })
)

(define-read-only (get-contribution (project-id uint) (contributor principal))
  (map-get? contributions { project-id: project-id, contributor: contributor })
)

(define-private (validate-amount (amount uint))
  (if (> amount u0)
      (ok true)
      (err ERR-INVALID-AMOUNT))
)

(define-private (validate-project-id (project-id uint))
  (if (is-some (map-get? projects project-id))
      (ok true)
      (err ERR-PROJECT-NOT-FOUND))
)

(define-private (validate-milestone-id (project-id uint) (milestone-id uint))
  (let ((project (unwrap! (map-get? projects project-id) (err ERR-PROJECT-NOT-FOUND))))
    (if (and (> milestone-id u0) (<= milestone-id (get milestone-count project)))
        (ok true)
        (err ERR-INVALID-MILESTONE-ID)))
)

(define-private (validate-status (status uint))
  (if (or (is-eq status u0) (is-eq status u1) (is-eq status u2))
      (ok true)
      (err ERR-INVALID-STATUS))
)

(define-private (validate-deadline (deadline uint))
  (if (> deadline block-height)
      (ok true)
      (err ERR-INVALID-DEADLINE))
)

(define-private (validate-fee-rate (rate uint))
  (if (<= rate u10)
      (ok true)
      (err ERR-INVALID-FEE-RATE))
)

(define-private (validate-currency (cur (string-utf8 20)))
  (if (or (is-eq cur "STX") (is-eq cur "USD") (is-eq cur "BTC"))
      (ok true)
      (err ERR-INVALID-CURRENCY))
)

(define-private (validate-location (loc (string-utf8 100)))
  (if (and (> (len loc) u0) (<= (len loc) u100))
      (ok true)
      (err ERR-INVALID-LOCATION))
)

(define-private (validate-group-type (gtype (string-utf8 50)))
  (if (or (is-eq gtype "open-source") (is-eq gtype "community") (is-eq gtype "research"))
      (ok true)
      (err ERR-INVALID-GROUP-TYPE))
)

(define-private (validate-release-percent (percent uint))
  (if (and (> percent u0) (<= percent u100))
      (ok true)
      (err ERR-INVALID-RELEASE-PERCENT))
)

(define-private (is-owner (caller principal))
  (is-eq caller (var-get owner))
)

(define-private (is-verifier (caller principal))
  (match (var-get verifier-contract)
    some-verifier (is-eq caller some-verifier)
    false)
)

(define-public (set-owner (new-owner principal))
  (begin
    (asserts! (is-owner tx-sender) (err ERR-NOT-AUTHORIZED))
    (var-set owner new-owner)
    (ok true)
  )
)

(define-public (set-platform-fee-rate (new-rate uint))
  (begin
    (asserts! (is-owner tx-sender) (err ERR-NOT-AUTHORIZED))
    (try! (validate-fee-rate new-rate))
    (var-set platform-fee-rate new-rate)
    (ok true)
  )
)

(define-public (set-verifier-contract (contract principal))
  (begin
    (asserts! (is-owner tx-sender) (err ERR-NOT-AUTHORIZED))
    (asserts! (is-none (var-get verifier-contract)) (err ERR-OWNER-ALREADY-SET))
    (var-set verifier-contract (some contract))
    (ok true)
  )
)

(define-public (create-project (project-id uint) (funding-goal uint) (milestone-count uint) (deadline uint) (currency (string-utf8 20)) (location (string-utf8 100)) (group-type (string-utf8 50)))
  (begin
    (asserts! (is-none (map-get? projects project-id)) (err ERR-PROJECT-NOT-FOUND))
    (try! (validate-amount funding-goal))
    (try! (validate-deadline deadline))
    (try! (validate-currency currency))
    (try! (validate-location location))
    (try! (validate-group-type group-type))
    (map-set projects project-id
      {
        creator: tx-sender,
        funding-goal: funding-goal,
        current-funds: u0,
        milestone-count: milestone-count,
        completed-milestones: u0,
        deadline: deadline,
        status: u0,
        currency: currency,
        location: location,
        group-type: group-type
      }
    )
    (map-set project-contributors project-id (list))
    (print { event: "project-created", id: project-id })
    (ok true)
  )
)

(define-public (add-milestone (project-id uint) (milestone-id uint) (description (string-utf8 256)) (release-percent uint) (proof-hash (buff 32)))
  (let ((project (unwrap! (map-get? projects project-id) (err ERR-PROJECT-NOT-FOUND))))
    (asserts! (is-eq (get creator project) tx-sender) (err ERR-NOT-AUTHORIZED))
    (try! (validate-milestone-id project-id milestone-id))
    (try! (validate-release-percent release-percent))
    (map-set milestones { project-id: project-id, milestone-id: milestone-id }
      {
        description: description,
        release-percent: release-percent,
        verified: false,
        verifier: tx-sender,
        proof-hash: proof-hash
      }
    )
    (print { event: "milestone-added", project-id: project-id, milestone-id: milestone-id })
    (ok true)
  )
)

(define-public (contribute (project-id uint) (amount uint))
  (let ((project (unwrap! (map-get? projects project-id) (err ERR-PROJECT-NOT-FOUND))))
    (asserts! (< block-height (get deadline project)) (err ERR-DEADLINE-PASSED))
    (asserts! (is-eq (get status project) u0) (err ERR-INVALID-STATUS))
    (try! (validate-amount amount))
    (asserts! (is-none (map-get? contributions { project-id: project-id, contributor: tx-sender })) (err ERR-ALREADY-CONTRIBUTED))
    (try! (stx-transfer? amount tx-sender (as-contract tx-sender)))
    (map-set projects project-id (merge project { current-funds: (+ (get current-funds project) amount) }))
    (map-set contributions { project-id: project-id, contributor: tx-sender }
      {
        amount: amount,
        timestamp: block-height,
        refunded: false
      }
    )
    (map-set project-contributors project-id (unwrap-panic (as-max-len? (append (unwrap! (map-get? project-contributors project-id) (err ERR-PROJECT-NOT-FOUND)) tx-sender) u1000)))
    (let ((fee (* amount (var-get platform-fee-rate))))
      (try! (as-contract (stx-transfer? fee tx-sender (var-get owner))))
    )
    (print { event: "contribution-made", project-id: project-id, amount: amount })
    (ok true)
  )
)

(define-public (verify-milestone (project-id uint) (milestone-id uint))
  (let ((project (unwrap! (map-get? projects project-id) (err ERR-PROJECT-NOT-FOUND)))
        (milestone (unwrap! (map-get? milestones { project-id: project-id, milestone-id: milestone-id }) (err ERR-INVALID-MILESTONE-ID))))
    (asserts! (is-verifier tx-sender) (err ERR-NOT-AUTHORIZED))
    (asserts! (not (get verified milestone)) (err ERR-MILESTONE-NOT-VERIFIED))
    (asserts! (is-eq (get status project) u0) (err ERR-INVALID-STATUS))
    (map-set milestones { project-id: project-id, milestone-id: milestone-id } (merge milestone { verified: true, verifier: tx-sender }))
    (let ((release-amount (/ (* (get current-funds project) (get release-percent milestone)) u100)))
      (try! (as-contract (stx-transfer? release-amount tx-sender (get creator project))))
      (map-set projects project-id (merge project { current-funds: (- (get current-funds project) release-amount), completed-milestones: (+ (get completed-milestones project) u1) }))
    )
    (if (is-eq (get completed-milestones project) (get milestone-count project))
        (map-set projects project-id (merge project { status: u1 }))
        (ok true)
    )
    (print { event: "milestone-verified", project-id: project-id, milestone-id: milestone-id })
    (ok true)
  )
)

(define-public (request-refund (project-id uint))
  (let ((project (unwrap! (map-get? projects project-id) (err ERR-PROJECT-NOT-FOUND)))
        (contrib (unwrap! (map-get? contributions { project-id: project-id, contributor: tx-sender }) (err ERR-NOT-AUTHORIZED))))
    (asserts! (> block-height (get deadline project)) (err ERR-REFUND-NOT-ALLOWED))
    (asserts! (is-eq (get status project) u0) (err ERR-INVALID-STATUS))
    (asserts! (not (get refunded contrib)) (err ERR-REFUND-NOT-ALLOWED))
    (try! (as-contract (stx-transfer? (get amount contrib) tx-sender tx-sender)))
    (map-set contributions { project-id: project-id, contributor: tx-sender } (merge contrib { refunded: true }))
    (map-set projects project-id (merge project { current-funds: (- (get current-funds project) (get amount contrib)) }))
    (print { event: "refund-requested", project-id: project-id, amount: (get amount contrib) })
    (ok true)
  )
)

(define-public (cancel-project (project-id uint))
  (let ((project (unwrap! (map-get? projects project-id) (err ERR-PROJECT-NOT-FOUND))))
    (asserts! (is-eq (get creator project) tx-sender) (err ERR-NOT-AUTHORIZED))
    (asserts! (is-eq (get status project) u0) (err ERR-INVALID-STATUS))
    (map-set projects project-id (merge project { status: u2 }))
    (print { event: "project-cancelled", id: project-id })
    (ok true)
  )
)

(define-public (get-project-status (project-id uint))
  (ok (get status (unwrap! (map-get? projects project-id) (err ERR-PROJECT-NOT-FOUND))))
)

(define-public (get-current-funds (project-id uint))
  (ok (get current-funds (unwrap! (map-get? projects project-id) (err ERR-PROJECT-NOT-FOUND))))
)

(define-public (get-completed-milestones (project-id uint))
  (ok (get completed-milestones (unwrap! (map-get? projects project-id) (err ERR-PROJECT-NOT-FOUND))))
)