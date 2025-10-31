// Middleware to attach Socket.IO instance to requests
const attachSocketIO = (io) => {
  return (req, res, next) => {
    req.io = io;
    next();
  };
};

module.exports = attachSocketIO;