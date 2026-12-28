const db = require("../../config/db");
const { uploadFile, deleteFile } = require("../../utils/cloudinaryUploader");

/* Optional SEO metadata is capped to the VARCHAR(200) column length. */
const normalizeGalleryText = (value) => {
  if (value === undefined || value === null) return undefined;
  const trimmed = String(value).trim().slice(0, 200);
  return trimmed ? trimmed : null;
};

/* ===================== LIST ALL GALLERY IMAGES (ADMIN) ===================== */
const getAdminGallery = async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM kolkata_gallery ORDER BY sort_order ASC, id DESC"
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error("Admin getAdminGallery error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

/* ===================== LIST PUBLIC GALLERY IMAGES =====================
 * GET /api/kolkata-gallery  -> active images for the storefront
 */
const getPublicGallery = async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT id, image_url, alt_text, caption FROM kolkata_gallery WHERE is_active = 1 ORDER BY sort_order ASC, id DESC"
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error("getPublicGallery error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

/* ===================== UPLOAD GALLERY IMAGES (ADMIN) =====================
 * POST /api/admin/kolkata-gallery
 * Multipart field "images" (one or more). Supports all common image formats.
 * Optional body fields "alt_text" and "caption" seed the SEO metadata.
 */
const uploadGalleryImages = async (req, res) => {
  try {
    const files = req.files;
    if (!files || files.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "No images uploaded" });
    }

    const altText = normalizeGalleryText(req.body?.alt_text) ?? null;
    const caption = normalizeGalleryText(req.body?.caption) ?? altText;

    const uploaded = [];
    for (const file of files) {
      const uploadRes = await uploadFile(file, "printynozzle/kolkata-gallery", "image");
      const [result] = await db.query(
        `INSERT INTO kolkata_gallery (image_url, public_id, alt_text, caption, is_active, sort_order)
         VALUES (?, ?, ?, ?, 1, 0)`,
        [
          uploadRes.secure_url,
          uploadRes.public_id || null,
          altText,
          caption,
        ]
      );
      uploaded.push({
        id: result.insertId,
        image_url: uploadRes.secure_url,
        public_id: uploadRes.public_id,
        alt_text: altText,
        caption,
      });
    }

    return res.status(201).json({
      success: true,
      message: `${uploaded.length} image(s) uploaded`,
      data: uploaded,
    });
  } catch (error) {
    console.error("Admin uploadGalleryImages error:", error);
    return res.status(500).json({ success: false, message: "Gallery upload failed" });
  }
};

/* ===================== UPDATE GALLERY IMAGE META (ADMIN) =====================
 * PUT /api/admin/kolkata-gallery/:id
 * Optional "Title / Alt Text" + "Caption" for Google Image SEO.
 */
const updateGalleryImage = async (req, res) => {
  try {
    const { id } = req.params;
    const [existing] = await db.query(
      "SELECT id FROM kolkata_gallery WHERE id = ?",
      [id]
    );
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: "Gallery image not found" });
    }

    const altText = normalizeGalleryText(req.body?.alt_text);
    const caption = normalizeGalleryText(req.body?.caption);
    const updates = [];
    const values = [];
    if (altText !== undefined) {
      updates.push("alt_text = ?");
      values.push(altText);
    }
    if (caption !== undefined) {
      updates.push("caption = ?");
      values.push(caption);
    }
    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: "No fields to update" });
    }
    values.push(id);

    await db.query(
      `UPDATE kolkata_gallery SET ${updates.join(", ")} WHERE id = ?`,
      values
    );
    const [rows] = await db.query(
      "SELECT id, image_url, public_id, alt_text, caption, is_active, sort_order FROM kolkata_gallery WHERE id = ?",
      [id]
    );
    return res.status(200).json({ success: true, data: rows[0] });
  } catch (error) {
    console.error("Admin updateGalleryImage error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

/* ===================== DELETE GALLERY IMAGE (ADMIN) ===================== */
const deleteGalleryImage = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await db.query(
      "SELECT public_id FROM kolkata_gallery WHERE id = ?",
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Gallery image not found" });
    }

    const publicId = rows[0].public_id;
    if (publicId) {
      await deleteFile(publicId, "image").catch((err) =>
        console.warn("Cloudinary delete warning:", err.message)
      );
    }

    const [result] = await db.query("DELETE FROM kolkata_gallery WHERE id = ?", [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: "Gallery image not found" });
    }

    return res.status(200).json({ success: true, message: "Gallery image deleted" });
  } catch (error) {
    console.error("Admin deleteGalleryImage error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

module.exports = {
  getPublicGallery,
  getAdminGallery,
  uploadGalleryImages,
  updateGalleryImage,
  deleteGalleryImage,
};
