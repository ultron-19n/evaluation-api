const express = require('express');
const db = require('../db');
const verifyToken = require('../middleware/auth');
const allowRoles = require('../middleware/role');
const bcrypt = require('bcryptjs');
const router = express.Router();

const SELECT_USER =
  'SELECT u.id, u.full_name, u.email, u.role, u.position, u.phone, u.department_id, u.academic_rank_id, d.name AS department ' +
  'FROM users u LEFT JOIN departments d ON u.department_id = d.id';

router.get('/', async (req, res) => {
    try {
        const { search, department_id } = req.query;
        let sql = SELECT_USER + ' WHERE 1=1';
        let params = [];

        if (search) {
            sql += ' AND u.full_name LIKE ?';
            params.push(`%${search}%`);
        }

        if (department_id) {
            sql += ' AND u.department_id = ?';
            params.push(department_id);
        }

        sql += ' ORDER BY u.id ASC';

        const [rows] = await db.query(sql, params);
        res.json({
            status: 'success',
            message: `พบข้อมูล ${rows.length} รายการ`,
            data: rows
        });
    } catch (err) {
        res.status(500).json({
            status: 'error',
            message: err.message,
            data: null
        });
    }
});

// ต้องวางไว้เหนือ router.get('/:id')
router.get('/evaluatees', verifyToken, allowRoles(['admin', 'evaluator']), async (req, res) => {
    try {
        const [rows] = await db.query(
            SELECT_USER + " WHERE u.role = 'evaluatee' ORDER BY u.id"
        );
        res.json({
            status: 'success',
            message: `พบ ${rows.length} คน`,
            data: rows
        });
    } catch (err) {
        res.status(500).json({
            status: 'error',
            message: err.message,
            data: null
        });
    }
});

router.get('/:id', async (req, res) => {
    try {
        const id = req.params.id;
        const [rows] = await db.query(SELECT_USER + ' WHERE u.id = ?', [id]);

        if (rows.length === 0) {
            return res.status(404).json({
                status: 'error',
                message: 'ไม่พบบุคลากร id ' + id,
                data: null
            });
        }

        res.json({
            status: 'success',
            message: 'พบข้อมูล',
            data: rows[0]
        });
    } catch (err) {
        res.status(500).json({
            status: 'error',
            message: err.message,
            data: null
        });
    }
});

router.post('/', verifyToken, allowRoles(['admin']), async (req, res) => {
  const { full_name, email, password, role, department_id, academic_rank_id } = req.body;

  const errors = [];
  if (!full_name) {
    errors.push('กรุณากรอกชื่อ-สกุล');
  }
  if (!email || !email.includes('@')) {
    errors.push('อีเมลต้องมีเครื่องหมาย @');
  }
  if (!password || password.length < 4) {
    errors.push('รหัสผ่านต้องยาวอย่างน้อย 4 ตัว');
  }
  if (!['admin', 'evaluatee', 'evaluator'].includes(role)) {
    errors.push('บทบาทต้องเป็น admin, evaluatee หรือ evaluator');
  }
  if (errors.length > 0) {
    return res.status(400).json({
      status: 'error',
      message: 'ข้อมูลไม่ถูกต้อง ' + errors.length + ' ข้อ',
      data: errors
    });
  }

  try {
    const password_hash = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      'INSERT INTO users (full_name, email, password_hash, role, department_id, academic_rank_id) VALUES (?, ?, ?, ?, ?, ?)',
      [full_name, email, password_hash, role, department_id || null, academic_rank_id || null]
    );
    res.status(201).json({
      status: 'success',
      message: 'เพิ่มบุคลากรแล้ว',
      data: { id: result.insertId, full_name, email, role }
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        status: 'error',
        message: 'อีเมล ' + email + ' มีในระบบแล้ว',
        data: null
      });
    }
    throw err;
  }
});

router.put('/:id', verifyToken, allowRoles(['admin']), async (req, res) => {
  const id = req.params.id;
  const { full_name, email, role, department_id, academic_rank_id } = req.body;

  const errors = [];
  if (!full_name) {
    errors.push('กรุณากรอกชื่อ-สกุล');
  }
  if (!email || !email.includes('@')) {
    errors.push('อีเมลต้องมีเครื่องหมาย @');
  }
  if (!['admin', 'evaluatee', 'evaluator'].includes(role)) {
    errors.push('บทบาทต้องเป็น admin, evaluatee หรือ evaluator');
  }
  if (errors.length > 0) {
    return res.status(400).json({
      status: 'error',
      message: 'ข้อมูลไม่ถูกต้อง ' + errors.length + ' ข้อ',
      data: errors
    });
  }

  try {
    const [result] = await db.query(
      'UPDATE users SET email = ?, full_name = ?, role = ?, department_id = ?, academic_rank_id = ? WHERE id = ?',
      [email, full_name, role, department_id || null, academic_rank_id || null, id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'ไม่พบบุคลากร id ' + id,
        data: null
      });
    }
    res.json({
      status: 'success',
      message: 'แก้ไขบุคลากรแล้ว',
      data: { id: Number(id), full_name, email, role, department_id, academic_rank_id }
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        status: 'error',
        message: 'อีเมล ' + email + ' มีในระบบแล้ว',
        data: null
      });
    }
    throw err;
  }
});

router.delete('/:id', verifyToken, allowRoles(['admin']), async (req, res) => {
  const id = req.params.id;
  try {
    const [result] = await db.query('DELETE FROM users WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'ไม่พบบุคลากร id ' + id,
        data: null
      });
    }
    res.json({
      status: 'success',
      message: 'ลบบุคลากรแล้ว',
      data: null
    });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({
        status: 'error',
        message: 'ลบไม่ได้ บุคลากรนี้มีข้อมูลการประเมินอยู่ในระบบแล้ว',
        data: null
      });
    }
    throw err;
  }
});

module.exports = router;