-- CreateEnum
CREATE TYPE "AlbumStudentStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'CONFIRMED');

-- CreateEnum
CREATE TYPE "AlbumPhotoKind" AS ENUM ('INDIVIDUAL', 'COMMON');

-- CreateTable
CREATE TABLE "AlbumProject" (
    "id" TEXT NOT NULL,
    "classToken" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "schoolName" TEXT,
    "className" TEXT,
    "shootId" TEXT,
    "clientId" TEXT,
    "maxPortraitsPerChild" INTEGER NOT NULL DEFAULT 4,
    "maxCommonLikes" INTEGER NOT NULL DEFAULT 15,
    "allowDownload" BOOLEAN NOT NULL DEFAULT true,
    "commonDriveUrl" TEXT,
    "deadline" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AlbumProject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AlbumStudent" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "bookCaption" TEXT,
    "pinCode" TEXT NOT NULL,
    "accessToken" TEXT NOT NULL,
    "parentName" TEXT,
    "parentContact" TEXT,
    "parentComment" TEXT,
    "status" "AlbumStudentStatus" NOT NULL DEFAULT 'PENDING',
    "confirmedAt" TIMESTAMP(3),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AlbumStudent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AlbumPhoto" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "studentId" TEXT,
    "kind" "AlbumPhotoKind" NOT NULL DEFAULT 'COMMON',
    "filename" TEXT NOT NULL,
    "previewUrl" TEXT NOT NULL,
    "downloadUrl" TEXT,
    "storageKey" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AlbumPhoto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AlbumStudentChoice" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "photoId" TEXT NOT NULL,
    "isLiked" BOOLEAN NOT NULL DEFAULT false,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "comment" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AlbumStudentChoice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AlbumProject_classToken_key" ON "AlbumProject"("classToken");

-- CreateIndex
CREATE UNIQUE INDEX "AlbumStudent_accessToken_key" ON "AlbumStudent"("accessToken");

-- CreateIndex
CREATE INDEX "AlbumStudent_projectId_sortOrder_idx" ON "AlbumStudent"("projectId", "sortOrder");

-- CreateIndex
CREATE INDEX "AlbumPhoto_projectId_kind_sortOrder_idx" ON "AlbumPhoto"("projectId", "kind", "sortOrder");

-- CreateIndex
CREATE INDEX "AlbumPhoto_studentId_sortOrder_idx" ON "AlbumPhoto"("studentId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "AlbumStudentChoice_studentId_photoId_key" ON "AlbumStudentChoice"("studentId", "photoId");

-- AddForeignKey
ALTER TABLE "AlbumProject" ADD CONSTRAINT "AlbumProject_shootId_fkey" FOREIGN KEY ("shootId") REFERENCES "Shoot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlbumProject" ADD CONSTRAINT "AlbumProject_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlbumStudent" ADD CONSTRAINT "AlbumStudent_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "AlbumProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlbumPhoto" ADD CONSTRAINT "AlbumPhoto_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "AlbumProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlbumPhoto" ADD CONSTRAINT "AlbumPhoto_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "AlbumStudent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlbumStudentChoice" ADD CONSTRAINT "AlbumStudentChoice_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "AlbumStudent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlbumStudentChoice" ADD CONSTRAINT "AlbumStudentChoice_photoId_fkey" FOREIGN KEY ("photoId") REFERENCES "AlbumPhoto"("id") ON DELETE CASCADE ON UPDATE CASCADE;
