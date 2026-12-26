require('dotenv').config();
const express = require('express');
const departmentRouter = require('./routes/departments');
const userRouter = require('./routes/users');
const academicRankRouter = require('./routes/academicRanks');
const authRouter = require('./routes/auth');

const app = express();
app.use(express.json());
app.use(express.static('public'));

app.use('/api/departments', departmentRouter);
app.use('/api/users', userRouter);
app.use('/api/academic-ranks', academicRankRouter);
app.use('/api/evaluatees', userRouter);
app.use('/api/auth', authRouter);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log('เซิร์ฟเวอร์ทำงานที่พอร์ต ' + PORT);
});