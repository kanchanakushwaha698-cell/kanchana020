const mongoose = require('mongoose');
require('dotenv').config();
const User = require('../src/models/User');
(async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    const admin = await User.findOne({ username: 'admin' });
    if (!admin) {
      console.log('Admin not found');
    } else {
      console.log('Admin role:', admin.role);
      console.log('Admin permissions field:', admin.permissions);
    }
  } catch (e) {
    console.error(e);
  } finally {
    await mongoose.disconnect();
  }
})();
