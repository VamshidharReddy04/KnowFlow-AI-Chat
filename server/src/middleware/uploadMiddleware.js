import multer from "multer";
import path from "path";

const storage = multer.memoryStorage();

const allowedExtensions = [".pdf", ".txt"];

const upload = multer({
  storage,

  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
    files: 1,
  },

  fileFilter: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();

    if (!allowedExtensions.includes(extension)) {
      const error = new Error("Only PDF and TXT files are supported.");
      error.status = 400;
      return callback(error);
    }

    callback(null, true);
  },
});

export default upload;
