"""Model AI buatan sendiri: bobot masuk akal, data kosong netral, alasan sesuai kondisi."""

from app.ml import Candidate, ChoiceModel, HospitalRanker


def weights():
    model = ChoiceModel.load()
    return dict(zip(model.feature_names, model.weights))


def test_learned_weights_have_sensible_signs():
    w = weights()
    assert w["waktu_menit"] < 0 and w["log_jarak"] < 0  # makin jauh makin buruk
    assert w["rasio_bed"] > 0 and w["status_skor"] > 0  # tempat tidur tersedia lebih baik
    assert w["urg_waktu"] < 0  # saat darurat, waktu makin penting


def test_closer_hospital_with_beds_wins_and_probabilities_sum_to_one():
    ranker = HospitalRanker()
    near = Candidate(id="near", distance_km=1, bed_ratio=0.3, status="available", rating=4.0, kelas="B", n_services=6, has_igd=True)
    far = Candidate(id="far", distance_km=12, bed_ratio=0.3, status="available", rating=4.0, kelas="B", n_services=6, has_igd=True)
    full = Candidate(id="full", distance_km=1, bed_ratio=0.0, status="full", rating=4.0, kelas="B", n_services=6, has_igd=True)
    scored = ranker.score([far, full, near], urgent=False)
    assert scored[2].rank == 1 and scored[2].utility > scored[0].utility and scored[2].utility > scored[1].utility
    assert abs(sum(s.probability for s in scored if s.probability is not None) - 1) < 1e-9
    assert scored[2].reasons


def test_missing_data_is_neutral_not_penalised():
    ranker = HospitalRanker()
    known = Candidate(id="a", distance_km=2, bed_ratio=0.2, status="available", rating=4.0, kelas="B", n_services=6, has_igd=True)
    blank = Candidate(id="b", distance_km=2, kelas="B", n_services=6, has_igd=True)
    a, b = ranker.score([known, blank], urgent=False)
    assert a.utility > b.utility  # laporan baik tetap lebih baik daripada tanpa laporan
    assert b.utility > ranker.score([Candidate(id="c", distance_km=2, bed_ratio=0.0, status="full", kelas="B", n_services=6, has_igd=True)], False)[0].utility
