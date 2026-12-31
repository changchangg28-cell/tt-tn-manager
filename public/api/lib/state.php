<?php
if (!defined('TT_TN_API')) {
    http_response_code(403);
    exit;
}

function load_cai_dat(PDO $pdo): array {
    $stmt = $pdo->query('SELECT config_json FROM cai_dat WHERE id = 1 LIMIT 1');
    $row = $stmt->fetch();
    if (!$row) {
        return ['phan_quyen' => default_permission_matrix()];
    }
    $decoded = json_decode($row['config_json'], true);
    if (!is_array($decoded)) {
        $decoded = [];
    }
    $decoded['phan_quyen'] = normalize_permission_matrix($decoded['phan_quyen'] ?? null);
    return $decoded;
}

function json_decode_array(?string $json, array $fallback = []): array {
    if ($json === null || $json === '') {
        return $fallback;
    }
    $d = json_decode($json, true);
    return is_array($d) ? $d : $fallback;
}

function json_decode_map_or_null(?string $json) {
    if ($json === null || $json === '') {
        return null;
    }
    $d = json_decode($json, true);
    return is_array($d) ? $d : null;
}

function format_gv_row(array $r): array {
    $out = [
        'id' => $r['id'],
        'ma_gv' => $r['ma_gv'],
        'hoc_vi' => $r['hoc_vi'],
        'ho_ten' => $r['ho_ten'],
        'chuc_vu' => $r['chuc_vu'],
        'don_vi' => $r['don_vi'],
        'email' => $r['email'],
        'han_muc_sv' => (int)$r['han_muc_sv'],
        'co_the_lam_truong_tb' => (bool)$r['co_the_lam_truong_tb'],
        'co_the_lam_thu_ky' => (bool)$r['co_the_lam_thu_ky'],
        'dang_hoat_dong' => (bool)$r['dang_hoat_dong'],
    ];
    if ($r['sdt'] !== null && $r['sdt'] !== '') {
        $out['sdt'] = $r['sdt'];
    }
    return $out;
}

function format_sv_row(array $r): array {
    $out = [
        'mssv' => $r['mssv'],
        'ho_dem' => $r['ho_dem'],
        'ten' => $r['ten'],
        'lop' => $r['lop'],
        'khoa_hoc' => $r['khoa_hoc'],
        'email' => $r['email'],
        'sdt' => $r['sdt'],
    ];
    if ($r['ghi_chu'] !== null && $r['ghi_chu'] !== '') {
        $out['ghi_chu'] = $r['ghi_chu'];
    }
    return $out;
}

function format_dv_row(array $r): array {
    $out = [
        'id' => $r['id'],
        'ten_don_vi' => $r['ten_don_vi'],
        'loai' => $r['loai'],
        'dia_chi' => $r['dia_chi'],
        'dang_hoat_dong' => (bool)$r['dang_hoat_dong'],
    ];
    if ($r['nguoi_huong_dan_ngoai'] !== null) {
        $out['nguoi_huong_dan_ngoai'] = $r['nguoi_huong_dan_ngoai'];
    }
    if ($r['email_lien_he'] !== null) {
        $out['email_lien_he'] = $r['email_lien_he'];
    }
    if ($r['chi_tieu_lab'] !== null) {
        $out['chi_tieu_lab'] = (int)$r['chi_tieu_lab'];
    }
    return $out;
}

function format_rubric_row(array $r): array {
    return [
        'id' => $r['id'],
        'hoc_phan' => $r['hoc_phan'],
        'ap_dung_cho' => $r['ap_dung_cho'],
        'phien_ban' => $r['phien_ban'],
        'ten_rubric' => $r['ten_rubric'],
        'tieu_chi' => json_decode_array($r['tieu_chi_json'], []),
        'dang_su_dung' => (bool)$r['dang_su_dung'],
    ];
}

function format_dot_row(array $r): array {
    $out = [
        'id' => $r['id'],
        'hoc_phan' => $r['hoc_phan'],
        'loai_dot' => $r['loai_dot'],
        'ten_dot' => $r['ten_dot'],
        'thang' => (int)$r['thang'],
        'nam' => (int)$r['nam'],
        'ma_mon' => $r['ma_mon'],
        'trong_so_gvhd' => (int)$r['trong_so_gvhd'],
        'trong_so_hd' => (int)$r['trong_so_hd'],
        'cau_hinh_phan_tu_dong' => json_decode_array($r['cau_hinh_phan_tu_dong_json'], [
            'so_thanh_vien_moi_tb' => 3,
            'giu_gv_da_gan' => true,
            'tranh_gvhd_cham_nhom_minh' => true,
            'gom_theo_tu_khoa' => false,
        ]),
        'snapshot_cai_dat' => json_decode_array($r['snapshot_cai_dat_json'], []),
        'trang_thai' => $r['trang_thai'],
    ];
    foreach ([
        'rubric_gvhd_id',
        'rubric_hd_id',
        'truong_hoi_dong_id',
        'link_drive_dot',
        'so_qd_phan_cong',
        'ngay_qd_phan_cong',
        'so_qd_hoi_dong',
        'ngay_qd_hoi_dong',
        'so_qd_cong_nhan',
        'ngay_qd_cong_nhan',
        'so_to_trinh_dac_cach',
        'ngay_to_trinh',
        'locked_at',
        'locked_by',
        'ly_do_mo_khoa',
        'ghi_chu',
    ] as $opt) {
        if ($r[$opt] !== null) {
            $out[$opt] = $r[$opt];
        }
    }
    return $out;
}

function format_tb_row(array $r): array {
    $out = [
        'id' => $r['id'],
        'dot_id' => $r['dot_id'],
        'ten_tieu_ban' => $r['ten_tieu_ban'],
        'thu_tu' => (int)$r['thu_tu'],
    ];
    foreach (['ngay_bao_ve', 'gio_bat_dau', 'gio_ket_thuc', 'phong'] as $opt) {
        if ($r[$opt] !== null) {
            $out[$opt] = $r[$opt];
        }
    }
    return $out;
}

function format_tvhd_row(array $r): array {
    return [
        'id' => $r['id'],
        'tieu_ban_id' => $r['tieu_ban_id'],
        'giang_vien_id' => $r['giang_vien_id'],
        'vai_tro' => $r['vai_tro'],
        'snapshot_hoc_vi' => $r['snapshot_hoc_vi'],
        'snapshot_ho_ten' => $r['snapshot_ho_ten'],
        'snapshot_chuc_vu' => $r['snapshot_chuc_vu'],
        'thu_tu' => (int)$r['thu_tu'],
    ];
}

function format_nhom_row(array $r): array {
    $out = [
        'id' => $r['id'],
        'dot_id' => $r['dot_id'],
        'ma_nhom' => $r['ma_nhom'],
        'hinh_thuc' => $r['hinh_thuc'],
        'ten_de_tai' => $r['ten_de_tai'],
        'tu_khoa' => json_decode_array($r['tu_khoa_json'], []),
    ];
    foreach (['gvhd_id', 'tieu_ban_id', 'link_drive_thu_muc', 'link_san_pham', 'ghi_chu_doc_truoc', 'ghi_chu'] as $opt) {
        if ($r[$opt] !== null) {
            $out[$opt] = $r[$opt];
        }
    }
    if ($r['thu_tu_bao_ve'] !== null) {
        $out['thu_tu_bao_ve'] = (int)$r['thu_tu_bao_ve'];
    }
    if ($r['da_doc_boi_hd'] !== null) {
        $out['da_doc_boi_hd'] = (bool)$r['da_doc_boi_hd'];
    }
    return $out;
}

function format_luot_row(array $r): array {
    $out = [
        'id' => $r['id'],
        'dot_id' => $r['dot_id'],
        'sinh_vien_mssv' => $r['sinh_vien_mssv'],
        'nhom_de_tai_id' => $r['nhom_de_tai_id'],
        'lan_thu' => (int)$r['lan_thu'],
        'ten_de_tai' => $r['ten_de_tai'],
        'trang_thai_du_thi' => $r['trang_thai_du_thi'],
        'diem_gvhd' => to_nullable_float($r['diem_gvhd']),
        'diem_hd_nhap_tay' => to_nullable_float($r['diem_hd_nhap_tay']),
        'dac_cach_diem_quy_doi' => to_nullable_float($r['dac_cach_diem_quy_doi']),
    ];
    foreach (['tieu_ban_id', 'gvhd_id', 'don_vi_thuc_tap_id', 'dac_cach_loai', 'dac_cach_so_qd', 'noi_dung_hoi_dap', 'ghi_chu'] as $opt) {
        if ($r[$opt] !== null) {
            $out[$opt] = $r[$opt];
        }
    }
    $rub = json_decode_map_or_null($r['chi_tiet_rubric_gvhd_json']);
    if ($rub !== null) {
        $out['chi_tiet_rubric_gvhd'] = $rub;
    }
    return $out;
}

function format_dtv_row(array $r): array {
    $out = [
        'id' => $r['id'],
        'luot_id' => $r['luot_id'],
        'thanh_vien_id' => $r['thanh_vien_id'],
        'diem' => (float)$r['diem'],
        'nguon_nhap' => $r['nguon_nhap'],
        'updated_at' => $r['updated_at'],
    ];
    $rub = json_decode_map_or_null($r['chi_tiet_rubric_json']);
    if ($rub !== null) {
        $out['chi_tiet_rubric'] = $rub;
    }
    if ($r['nhan_xet'] !== null) {
        $out['nhan_xet'] = $r['nhan_xet'];
    }
    return $out;
}

function format_ndt_row(array $r): array {
    return [
        'id' => $r['id'],
        'nhom_de_tai_id' => $r['nhom_de_tai_id'],
        'giang_vien_id' => $r['giang_vien_id'],
        'da_doc' => (bool)$r['da_doc'],
        'ghi_chu' => $r['ghi_chu'],
        'updated_at' => $r['updated_at'],
    ];
}

function format_audit_row(array $r): array {
    $out = [
        'id' => $r['id'],
        'thoi_gian' => $r['thoi_gian'],
        'actor' => $r['actor'],
        'hanh_dong' => $r['hanh_dong'],
        'doi_tuong' => $r['doi_tuong'],
        'chi_tiet' => $r['chi_tiet'],
    ];
    if ($r['dot_id'] !== null) {
        $out['dot_id'] = $r['dot_id'];
    }
    if ($r['ly_do'] !== null) {
        $out['ly_do'] = $r['ly_do'];
    }
    return $out;
}

function load_app_state(PDO $pdo, array $user): array {
    $isAdmin = ($user['role'] === 'admin');
    $gvId = $user['giang_vien_id'] ?: null;

    $giangViens = array_map('format_gv_row', $pdo->query('SELECT * FROM giang_viens ORDER BY ma_gv ASC')->fetchAll());
    $donViTTs = array_map('format_dv_row', $pdo->query('SELECT * FROM don_vi_thuc_taps ORDER BY id ASC')->fetchAll());
    $rubrics = array_map('format_rubric_row', $pdo->query('SELECT * FROM rubrics ORDER BY id ASC')->fetchAll());
    $caiDat = load_cai_dat($pdo);

    if ($isAdmin) {
        $sinhViens = array_map('format_sv_row', $pdo->query('SELECT * FROM sinh_viens ORDER BY mssv ASC')->fetchAll());
        $dots = array_map('format_dot_row', $pdo->query('SELECT * FROM dot_bao_caos ORDER BY created_at DESC, id DESC')->fetchAll());
        $tieuBans = array_map('format_tb_row', $pdo->query('SELECT * FROM tieu_bans ORDER BY dot_id ASC, thu_tu ASC')->fetchAll());
        $thanhVienHDs = array_map('format_tvhd_row', $pdo->query('SELECT * FROM thanh_vien_hds ORDER BY tieu_ban_id ASC, thu_tu ASC')->fetchAll());
        $nhoms = array_map('format_nhom_row', $pdo->query('SELECT * FROM nhom_de_tais ORDER BY dot_id ASC, ma_nhom ASC')->fetchAll());
        $luots = array_map('format_luot_row', $pdo->query('SELECT * FROM luot_bao_caos ORDER BY dot_id ASC, sinh_vien_mssv ASC')->fetchAll());
        $dtvs = array_map('format_dtv_row', $pdo->query('SELECT * FROM diem_thanh_vien_hds ORDER BY updated_at ASC')->fetchAll());
        $ndts = array_map('format_ndt_row', $pdo->query('SELECT * FROM nhom_doc_truoc_tvs ORDER BY updated_at ASC')->fetchAll());
        $auditLogs = array_map('format_audit_row', $pdo->query('SELECT * FROM audit_logs ORDER BY created_at DESC, thoi_gian DESC LIMIT 200')->fetchAll());
    } else {
        $allDotsRaw = $pdo->query('SELECT * FROM dot_bao_caos ORDER BY created_at DESC, id DESC')->fetchAll();
        $allTBsRaw = $pdo->query('SELECT * FROM tieu_bans ORDER BY dot_id ASC, thu_tu ASC')->fetchAll();
        $allTVHDsRaw = $pdo->query('SELECT * FROM thanh_vien_hds ORDER BY tieu_ban_id ASC, thu_tu ASC')->fetchAll();

        $myTBIds = [];
        $tbDotMap = [];
        foreach ($allTBsRaw as $tb) {
            $tbDotMap[$tb['id']] = $tb['dot_id'];
        }
        $memberDotIds = [];
        if ($gvId) {
            foreach ($allTVHDsRaw as $tv) {
                if ($tv['giang_vien_id'] === $gvId) {
                    $myTBIds[$tv['tieu_ban_id']] = true;
                    if (isset($tbDotMap[$tv['tieu_ban_id']])) {
                        $memberDotIds[$tbDotMap[$tv['tieu_ban_id']]] = true;
                    }
                }
            }
        }

        $chairDotIds = [];
        $allowedDotIds = [];
        $dots = [];
        foreach ($allDotsRaw as $d) {
            $isChair = ($gvId && $d['truong_hoi_dong_id'] === $gvId);
            if ($isChair) {
                $chairDotIds[$d['id']] = true;
            }
            if ($isChair || isset($memberDotIds[$d['id']])) {
                $allowedDotIds[$d['id']] = true;
                $dots[] = format_dot_row($d);
            }
        }

        $tieuBans = [];
        $allowedTBIds = [];
        foreach ($allTBsRaw as $tb) {
            if (isset($allowedDotIds[$tb['dot_id']])) {
                $tieuBans[] = format_tb_row($tb);
                $allowedTBIds[$tb['id']] = true;
            }
        }

        $thanhVienHDs = [];
        foreach ($allTVHDsRaw as $tv) {
            if (isset($allowedTBIds[$tv['tieu_ban_id']])) {
                $thanhVienHDs[] = format_tvhd_row($tv);
            }
        }

        $nhoms = [];
        $allowedNhomIds = [];
        foreach ($pdo->query('SELECT * FROM nhom_de_tais ORDER BY dot_id ASC, ma_nhom ASC')->fetchAll() as $n) {
            $inChairBatch = isset($chairDotIds[$n['dot_id']]);
            $inMyTB = ($n['tieu_ban_id'] !== null && isset($myTBIds[$n['tieu_ban_id']]));
            if ($inChairBatch || $inMyTB) {
                $nhoms[] = format_nhom_row($n);
                $allowedNhomIds[$n['id']] = true;
            }
        }

        $luots = [];
        $allowedLuotIds = [];
        $allowedMssvs = [];
        foreach ($pdo->query('SELECT * FROM luot_bao_caos ORDER BY dot_id ASC, sinh_vien_mssv ASC')->fetchAll() as $l) {
            $inChairBatch = isset($chairDotIds[$l['dot_id']]);
            $inMyTB = ($l['tieu_ban_id'] !== null && isset($myTBIds[$l['tieu_ban_id']]));
            $inAllowedNhom = isset($allowedNhomIds[$l['nhom_de_tai_id']]);
            if ($inChairBatch || $inMyTB || $inAllowedNhom) {
                $luots[] = format_luot_row($l);
                $allowedLuotIds[$l['id']] = true;
                $allowedMssvs[$l['sinh_vien_mssv']] = true;
            }
        }

        $dtvs = [];
        foreach ($pdo->query('SELECT * FROM diem_thanh_vien_hds ORDER BY updated_at ASC')->fetchAll() as $dtv) {
            if (isset($allowedLuotIds[$dtv['luot_id']])) {
                $dtvs[] = format_dtv_row($dtv);
            }
        }

        $ndts = [];
        foreach ($pdo->query('SELECT * FROM nhom_doc_truoc_tvs ORDER BY updated_at ASC')->fetchAll() as $ndt) {
            if (isset($allowedNhomIds[$ndt['nhom_de_tai_id']])) {
                $ndts[] = format_ndt_row($ndt);
            }
        }

        if (count($chairDotIds) > 0) {
            $sinhViens = array_map('format_sv_row', $pdo->query('SELECT * FROM sinh_viens ORDER BY mssv ASC')->fetchAll());
        } else {
            $sinhViens = [];
            foreach ($pdo->query('SELECT * FROM sinh_viens ORDER BY mssv ASC')->fetchAll() as $sv) {
                if (isset($allowedMssvs[$sv['mssv']])) {
                    $sinhViens[] = format_sv_row($sv);
                }
            }
        }
        $auditLogs = [];
    }

    return [
        'sinh_viens' => $sinhViens,
        'giang_viens' => $giangViens,
        'don_vi_thuc_taps' => $donViTTs,
        'rubrics' => $rubrics,
        'dot_bao_caos' => $dots,
        'tieu_bans' => $tieuBans,
        'thanh_vien_hds' => $thanhVienHDs,
        'nhom_de_tais' => $nhoms,
        'luot_bao_caos' => $luots,
        'diem_thanh_vien_hds' => $dtvs,
        'nhom_doc_truoc_tvs' => $ndts,
        'cai_dat' => $caiDat,
        'audit_logs' => $auditLogs,
    ];
}

function seed_relational_data(PDO $pdo, array $data, bool $replaceExisting = true): array {
    $pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
    try {
        if ($replaceExisting) {
            foreach ([
                'nhom_doc_truoc_tvs',
                'diem_thanh_vien_hds',
                'luot_bao_caos',
                'nhom_de_tais',
                'thanh_vien_hds',
                'tieu_bans',
                'dot_bao_caos',
                'rubrics',
                'don_vi_thuc_taps',
                'sinh_viens',
                'giang_viens',
                'audit_logs',
            ] as $tbl) {
                $pdo->exec("DELETE FROM `{$tbl}`");
            }
        }

        // giang_viens
        $stmtGv = $pdo->prepare(
            'REPLACE INTO giang_viens (id, ma_gv, hoc_vi, ho_ten, chuc_vu, don_vi, email, sdt, han_muc_sv, co_the_lam_truong_tb, co_the_lam_thu_ky, dang_hoat_dong)
             VALUES (:id, :ma_gv, :hoc_vi, :ho_ten, :chuc_vu, :don_vi, :email, :sdt, :han_muc_sv, :truong, :thuky, :active)'
        );
        foreach ($data['giang_viens'] ?? [] as $gv) {
            $stmtGv->execute([
                ':id' => $gv['id'],
                ':ma_gv' => $gv['ma_gv'],
                ':hoc_vi' => $gv['hoc_vi'] ?? '',
                ':ho_ten' => $gv['ho_ten'],
                ':chuc_vu' => $gv['chuc_vu'] ?? '',
                ':don_vi' => $gv['don_vi'] ?? '',
                ':email' => strtolower($gv['email']),
                ':sdt' => $gv['sdt'] ?? null,
                ':han_muc_sv' => (int)($gv['han_muc_sv'] ?? 10),
                ':truong' => !empty($gv['co_the_lam_truong_tb']) ? 1 : 0,
                ':thuky' => !empty($gv['co_the_lam_thu_ky']) ? 1 : 0,
                ':active' => array_key_exists('dang_hoat_dong', $gv) ? (!empty($gv['dang_hoat_dong']) ? 1 : 0) : 1,
            ]);
        }

        // sinh_viens
        $stmtSv = $pdo->prepare(
            'REPLACE INTO sinh_viens (mssv, ho_dem, ten, lop, khoa_hoc, email, sdt, ghi_chu)
             VALUES (:mssv, :ho_dem, :ten, :lop, :khoa_hoc, :email, :sdt, :ghi_chu)'
        );
        foreach ($data['sinh_viens'] ?? [] as $sv) {
            $stmtSv->execute([
                ':mssv' => $sv['mssv'],
                ':ho_dem' => $sv['ho_dem'] ?? '',
                ':ten' => $sv['ten'],
                ':lop' => $sv['lop'] ?? '',
                ':khoa_hoc' => $sv['khoa_hoc'] ?? '',
                ':email' => $sv['email'] ?? '',
                ':sdt' => $sv['sdt'] ?? '',
                ':ghi_chu' => $sv['ghi_chu'] ?? null,
            ]);
        }

        // don_vi_thuc_taps
        $stmtDv = $pdo->prepare(
            'REPLACE INTO don_vi_thuc_taps (id, ten_don_vi, loai, dia_chi, nguoi_huong_dan_ngoai, email_lien_he, chi_tieu_lab, dang_hoat_dong)
             VALUES (:id, :ten, :loai, :dia_chi, :nhd, :email, :chi_tieu, :active)'
        );
        foreach ($data['don_vi_thuc_taps'] ?? [] as $dv) {
            $stmtDv->execute([
                ':id' => $dv['id'],
                ':ten' => $dv['ten_don_vi'],
                ':loai' => $dv['loai'] ?? 'doanh_nghiep',
                ':dia_chi' => $dv['dia_chi'] ?? '',
                ':nhd' => $dv['nguoi_huong_dan_ngoai'] ?? null,
                ':email' => $dv['email_lien_he'] ?? null,
                ':chi_tieu' => isset($dv['chi_tieu_lab']) ? (int)$dv['chi_tieu_lab'] : null,
                ':active' => array_key_exists('dang_hoat_dong', $dv) ? (!empty($dv['dang_hoat_dong']) ? 1 : 0) : 1,
            ]);
        }

        // rubrics
        $stmtRub = $pdo->prepare(
            'REPLACE INTO rubrics (id, hoc_phan, ap_dung_cho, phien_ban, ten_rubric, tieu_chi_json, dang_su_dung)
             VALUES (:id, :hp, :ap, :pb, :ten, :tc, :active)'
        );
        foreach ($data['rubrics'] ?? [] as $r) {
            $stmtRub->execute([
                ':id' => $r['id'],
                ':hp' => $r['hoc_phan'],
                ':ap' => $r['ap_dung_cho'],
                ':pb' => $r['phien_ban'],
                ':ten' => $r['ten_rubric'],
                ':tc' => json_encode($r['tieu_chi'] ?? [], JSON_UNESCAPED_UNICODE),
                ':active' => array_key_exists('dang_su_dung', $r) ? (!empty($r['dang_su_dung']) ? 1 : 0) : 1,
            ]);
        }

        // cai_dat
        $cd = $data['cai_dat'] ?? [];
        $cd['phan_quyen'] = normalize_permission_matrix($cd['phan_quyen'] ?? null);
        $curVer = 1;
        $verRow = $pdo->query('SELECT version_seq FROM cai_dat WHERE id = 1 LIMIT 1')->fetch();
        if ($verRow) {
            $curVer = ((int)$verRow['version_seq']) + 1;
        }
        $stmtCd = $pdo->prepare(
            'REPLACE INTO cai_dat (id, config_json, version_seq) VALUES (1, :cfg, :ver)'
        );
        $stmtCd->execute([
            ':cfg' => json_encode($cd, JSON_UNESCAPED_UNICODE),
            ':ver' => $curVer,
        ]);

        // dot_bao_caos
        $stmtDot = $pdo->prepare(
            'REPLACE INTO dot_bao_caos (
                id, hoc_phan, loai_dot, ten_dot, thang, nam, ma_mon, trong_so_gvhd, trong_so_hd,
                rubric_gvhd_id, rubric_hd_id, truong_hoi_dong_id, link_drive_dot,
                cau_hinh_phan_tu_dong_json, so_qd_phan_cong, ngay_qd_phan_cong,
                so_qd_hoi_dong, ngay_qd_hoi_dong, so_qd_cong_nhan, ngay_qd_cong_nhan,
                so_to_trinh_dac_cach, ngay_to_trinh, snapshot_cai_dat_json,
                trang_thai, locked_at, locked_by, ly_do_mo_khoa, ghi_chu
            ) VALUES (
                :id, :hp, :loai, :ten, :thang, :nam, :ma_mon, :wg, :wh,
                :rg, :rh, :truong, :drive,
                :chptd, :sqd_pc, :nqd_pc,
                :sqd_hd, :nqd_hd, :sqd_cn, :nqd_cn,
                :stt_dc, :ntt, :snap,
                :tt, :lat, :lby, :lydo, :ghichu
            )'
        );
        foreach ($data['dot_bao_caos'] ?? [] as $d) {
            $stmtDot->execute([
                ':id' => $d['id'],
                ':hp' => $d['hoc_phan'],
                ':loai' => $d['loai_dot'] ?? 'chinh_thuc',
                ':ten' => $d['ten_dot'],
                ':thang' => (int)$d['thang'],
                ':nam' => (int)$d['nam'],
                ':ma_mon' => $d['ma_mon'],
                ':wg' => (int)$d['trong_so_gvhd'],
                ':wh' => (int)$d['trong_so_hd'],
                ':rg' => $d['rubric_gvhd_id'] ?? null,
                ':rh' => $d['rubric_hd_id'] ?? null,
                ':truong' => $d['truong_hoi_dong_id'] ?? null,
                ':drive' => $d['link_drive_dot'] ?? null,
                ':chptd' => json_encode($d['cau_hinh_phan_tu_dong'] ?? [], JSON_UNESCAPED_UNICODE),
                ':sqd_pc' => $d['so_qd_phan_cong'] ?? null,
                ':nqd_pc' => $d['ngay_qd_phan_cong'] ?? null,
                ':sqd_hd' => $d['so_qd_hoi_dong'] ?? null,
                ':nqd_hd' => $d['ngay_qd_hoi_dong'] ?? null,
                ':sqd_cn' => $d['so_qd_cong_nhan'] ?? null,
                ':nqd_cn' => $d['ngay_qd_cong_nhan'] ?? null,
                ':stt_dc' => $d['so_to_trinh_dac_cach'] ?? null,
                ':ntt' => $d['ngay_to_trinh'] ?? null,
                ':snap' => json_encode($d['snapshot_cai_dat'] ?? [], JSON_UNESCAPED_UNICODE),
                ':tt' => $d['trang_thai'] ?? 'nhap',
                ':lat' => $d['locked_at'] ?? null,
                ':lby' => $d['locked_by'] ?? null,
                ':lydo' => $d['ly_do_mo_khoa'] ?? null,
                ':ghichu' => $d['ghi_chu'] ?? null,
            ]);
        }

        // tieu_bans
        $stmtTb = $pdo->prepare(
            'REPLACE INTO tieu_bans (id, dot_id, ten_tieu_ban, ngay_bao_ve, gio_bat_dau, gio_ket_thuc, phong, thu_tu)
             VALUES (:id, :dot_id, :ten, :ngay, :gbd, :gkt, :phong, :thu_tu)'
        );
        foreach ($data['tieu_bans'] ?? [] as $tb) {
            $stmtTb->execute([
                ':id' => $tb['id'],
                ':dot_id' => $tb['dot_id'],
                ':ten' => $tb['ten_tieu_ban'],
                ':ngay' => $tb['ngay_bao_ve'] ?? null,
                ':gbd' => $tb['gio_bat_dau'] ?? null,
                ':gkt' => $tb['gio_ket_thuc'] ?? null,
                ':phong' => $tb['phong'] ?? null,
                ':thu_tu' => (int)($tb['thu_tu'] ?? 1),
            ]);
        }

        // thanh_vien_hds
        $stmtTv = $pdo->prepare(
            'REPLACE INTO thanh_vien_hds (id, tieu_ban_id, giang_vien_id, vai_tro, snapshot_hoc_vi, snapshot_ho_ten, snapshot_chuc_vu, thu_tu)
             VALUES (:id, :tb_id, :gv_id, :vai_tro, :hoc_vi, :ho_ten, :chuc_vu, :thu_tu)'
        );
        foreach ($data['thanh_vien_hds'] ?? [] as $tv) {
            $stmtTv->execute([
                ':id' => $tv['id'],
                ':tb_id' => $tv['tieu_ban_id'],
                ':gv_id' => $tv['giang_vien_id'],
                ':vai_tro' => $tv['vai_tro'],
                ':hoc_vi' => $tv['snapshot_hoc_vi'] ?? '',
                ':ho_ten' => $tv['snapshot_ho_ten'],
                ':chuc_vu' => $tv['snapshot_chuc_vu'] ?? '',
                ':thu_tu' => (int)($tv['thu_tu'] ?? 1),
            ]);
        }

        // nhom_de_tais
        $stmtNhom = $pdo->prepare(
            'REPLACE INTO nhom_de_tais (id, dot_id, ma_nhom, hinh_thuc, ten_de_tai, gvhd_id, tieu_ban_id, thu_tu_bao_ve, link_drive_thu_muc, link_san_pham, tu_khoa_json, ghi_chu_doc_truoc, da_doc_boi_hd, ghi_chu)
             VALUES (:id, :dot_id, :ma, :ht, :ten, :gvhd, :tb, :tt, :drive, :sp, :tk, :gcdt, :dadoc, :ghichu)'
        );
        foreach ($data['nhom_de_tais'] ?? [] as $n) {
            $stmtNhom->execute([
                ':id' => $n['id'],
                ':dot_id' => $n['dot_id'],
                ':ma' => $n['ma_nhom'],
                ':ht' => $n['hinh_thuc'] ?? 'ca_nhan',
                ':ten' => $n['ten_de_tai'],
                ':gvhd' => $n['gvhd_id'] ?? null,
                ':tb' => $n['tieu_ban_id'] ?? null,
                ':tt' => isset($n['thu_tu_bao_ve']) ? (int)$n['thu_tu_bao_ve'] : null,
                ':drive' => $n['link_drive_thu_muc'] ?? null,
                ':sp' => $n['link_san_pham'] ?? null,
                ':tk' => json_encode($n['tu_khoa'] ?? [], JSON_UNESCAPED_UNICODE),
                ':gcdt' => $n['ghi_chu_doc_truoc'] ?? null,
                ':dadoc' => array_key_exists('da_doc_boi_hd', $n) && $n['da_doc_boi_hd'] !== null ? (!empty($n['da_doc_boi_hd']) ? 1 : 0) : null,
                ':ghichu' => $n['ghi_chu'] ?? null,
            ]);
        }

        // luot_bao_caos
        $stmtLuot = $pdo->prepare(
            'REPLACE INTO luot_bao_caos (id, dot_id, sinh_vien_mssv, nhom_de_tai_id, tieu_ban_id, lan_thu, gvhd_id, ten_de_tai, don_vi_thuc_tap_id, trang_thai_du_thi, diem_gvhd, chi_tiet_rubric_gvhd_json, diem_hd_nhap_tay, dac_cach_loai, dac_cach_so_qd, dac_cach_diem_quy_doi, noi_dung_hoi_dap, ghi_chu)
             VALUES (:id, :dot_id, :mssv, :nhom_id, :tb_id, :lan_thu, :gvhd, :ten, :dv, :ttdt, :dgvhd, :rub_g, :dhd, :dcl, :dcsqd, :dcd, :hdap, :ghichu)'
        );
        foreach ($data['luot_bao_caos'] ?? [] as $l) {
            $stmtLuot->execute([
                ':id' => $l['id'],
                ':dot_id' => $l['dot_id'],
                ':mssv' => $l['sinh_vien_mssv'],
                ':nhom_id' => $l['nhom_de_tai_id'],
                ':tb_id' => $l['tieu_ban_id'] ?? null,
                ':lan_thu' => (int)($l['lan_thu'] ?? 1),
                ':gvhd' => $l['gvhd_id'] ?? null,
                ':ten' => $l['ten_de_tai'] ?? '',
                ':dv' => $l['don_vi_thuc_tap_id'] ?? null,
                ':ttdt' => $l['trang_thai_du_thi'] ?? 'binh_thuong',
                ':dgvhd' => to_nullable_float($l['diem_gvhd'] ?? null),
                ':rub_g' => isset($l['chi_tiet_rubric_gvhd']) && is_array($l['chi_tiet_rubric_gvhd']) ? json_encode($l['chi_tiet_rubric_gvhd'], JSON_UNESCAPED_UNICODE) : null,
                ':dhd' => to_nullable_float($l['diem_hd_nhap_tay'] ?? null),
                ':dcl' => $l['dac_cach_loai'] ?? null,
                ':dcsqd' => $l['dac_cach_so_qd'] ?? null,
                ':dcd' => to_nullable_float($l['dac_cach_diem_quy_doi'] ?? null),
                ':hdap' => $l['noi_dung_hoi_dap'] ?? null,
                ':ghichu' => $l['ghi_chu'] ?? null,
            ]);
        }

        // diem_thanh_vien_hds
        $stmtDtv = $pdo->prepare(
            'REPLACE INTO diem_thanh_vien_hds (id, luot_id, thanh_vien_id, diem, chi_tiet_rubric_json, nhan_xet, nguon_nhap, updated_at)
             VALUES (:id, :luot_id, :tv_id, :diem, :rub, :nx, :nguon, :uat)'
        );
        foreach ($data['diem_thanh_vien_hds'] ?? [] as $dtv) {
            $stmtDtv->execute([
                ':id' => $dtv['id'],
                ':luot_id' => $dtv['luot_id'],
                ':tv_id' => $dtv['thanh_vien_id'],
                ':diem' => (float)$dtv['diem'],
                ':rub' => isset($dtv['chi_tiet_rubric']) && is_array($dtv['chi_tiet_rubric']) ? json_encode($dtv['chi_tiet_rubric'], JSON_UNESCAPED_UNICODE) : null,
                ':nx' => $dtv['nhan_xet'] ?? null,
                ':nguon' => $dtv['nguon_nhap'] ?? 'thu_ky',
                ':uat' => $dtv['updated_at'] ?? now_iso(),
            ]);
        }

        // nhom_doc_truoc_tvs
        $stmtNdt = $pdo->prepare(
            'REPLACE INTO nhom_doc_truoc_tvs (id, nhom_de_tai_id, giang_vien_id, da_doc, ghi_chu, updated_at)
             VALUES (:id, :nhom_id, :gv_id, :dadoc, :ghichu, :uat)'
        );
        foreach ($data['nhom_doc_truoc_tvs'] ?? [] as $ndt) {
            $stmtNdt->execute([
                ':id' => $ndt['id'],
                ':nhom_id' => $ndt['nhom_de_tai_id'],
                ':gv_id' => $ndt['giang_vien_id'],
                ':dadoc' => !empty($ndt['da_doc']) ? 1 : 0,
                ':ghichu' => $ndt['ghi_chu'] ?? '',
                ':uat' => $ndt['updated_at'] ?? now_iso(),
            ]);
        }

        // audit_logs
        $stmtLog = $pdo->prepare(
            'REPLACE INTO audit_logs (id, thoi_gian, actor, hanh_dong, doi_tuong, dot_id, chi_tiet, ly_do)
             VALUES (:id, :tg, :actor, :hd, :dt, :dot_id, :ct, :ld)'
        );
        foreach ($data['audit_logs'] ?? [] as $log) {
            $stmtLog->execute([
                ':id' => $log['id'],
                ':tg' => $log['thoi_gian'] ?? now_iso(),
                ':actor' => $log['actor'] ?? 'system',
                ':hd' => $log['hanh_dong'] ?? '',
                ':dt' => $log['doi_tuong'] ?? '',
                ':dot_id' => $log['dot_id'] ?? null,
                ':ct' => $log['chi_tiet'] ?? '',
                ':ld' => $log['ly_do'] ?? null,
            ]);
        }

        $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
    } catch (Throwable $e) {
        $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
        throw $e;
    }

    return [
        'giang_viens' => count($data['giang_viens'] ?? []),
        'sinh_viens' => count($data['sinh_viens'] ?? []),
        'dot_bao_caos' => count($data['dot_bao_caos'] ?? []),
        'nhom_de_tais' => count($data['nhom_de_tais'] ?? []),
        'luot_bao_caos' => count($data['luot_bao_caos'] ?? []),
        'diem_thanh_vien_hds' => count($data['diem_thanh_vien_hds'] ?? []),
    ];
}
