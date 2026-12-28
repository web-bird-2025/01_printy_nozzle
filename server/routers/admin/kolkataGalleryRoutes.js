const express = require("express");
const router = express.Router();
const {
  getAdminGallery,
  uploadGalleryImages,
  updateGalleryImage,
  deleteGalleryImage,
} = require("../../controllers/admin/kolkataGalleryController");
const { protect, authorizeRoles } = require("../../middlewares/authMiddlewares");
const { galleryImageUpload } = require("../../middlewares/uploadMiddleware");

router.use(protect, authorizeRoles("admin"));

router.get("/", getAdminGallery);
router.post("/", galleryImageUpload.array("images", 10), uploadGalleryImages);
router.put("/:id", updateGalleryImage);
router.delete("/:id", deleteGalleryImage);

module.exports = router;
