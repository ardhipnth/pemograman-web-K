<?php

namespace App\Http\Controllers;

use App\Models\Service;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage; // <-- WAJIB DITAMBAHKAN UNTUK HAPUS FILE

class ServiceController extends Controller
{
    // READ: Mengambil semua data
    public function index()
    {
        return response()->json([
            'data' => Service::all()
        ], 200);
    }

    // FORM CREATE (Untuk API, kita cukup return pesan)
    public function create()
    {
        return response()->json(['message' => 'Form tambah layanan']);
    }

    // CREATE: Simpan data baru + VALIDATION + UPLOAD
    public function store(Request $request)
    {
        // TASK 03: VALIDATION (Tambahkan aturan untuk image)
        $request->validate([
            'nama' => 'required|max:100',
            'deskripsi' => 'required',
            'harga_per_kg' => 'required|integer|min:1000',
            'image' => 'nullable|image|max:2048', // Maksimal 2MB, harus berupa gambar
        ]);

        // TASK 02: BUILD FILE UPLOAD
        $imagePath = null;
        if ($request->hasFile('image')) {
            // Simpan file ke folder 'services' di dalam disk 'public'
            $imagePath = $request->file('image')->store('services', 'public');
        }

        // Simpan data ke database
        $service = Service::create([
            'nama' => $request->nama,
            'deskripsi' => $request->deskripsi,
            'harga_per_kg' => $request->harga_per_kg,
            'image' => $imagePath, // Simpan path ke database
        ]);

        return response()->json([
            'message' => 'Berhasil',
            'data' => $service
        ], 201); // 201 Created
    }

    // READ DETAIL
    public function show($id)
    {
        $service = Service::findOrFail($id);
        return response()->json([
            'data' => $service
        ], 200);
    }

    // FORM EDIT
    public function edit($id)
    {
        $service = Service::findOrFail($id);
        return response()->json(['message' => 'Form edit layanan', 'data' => $service]);
    }

    // UPDATE: Ubah data + VALIDATION + UPLOAD
    public function update(Request $request, $id)
    {
        // TASK 03: VALIDATION
        $request->validate([
            'nama' => 'required|max:100',
            'deskripsi' => 'required',
            'harga_per_kg' => 'required|integer|min:1000',
            'image' => 'nullable|image|max:2048',
        ]);

        $service = Service::findOrFail($id);

        $data = [
            'nama' => $request->nama,
            'deskripsi' => $request->deskripsi,
            'harga_per_kg' => $request->harga_per_kg,
        ];

        // TASK 02: HANDLE UPLOAD JIKA ADA GAMBAR BARU
        if ($request->hasFile('image')) {
            // Hapus gambar lama jika ada di storage
            if ($service->image && Storage::disk('public')->exists($service->image)) {
                Storage::disk('public')->delete($service->image);
            }
            // Simpan gambar baru
            $data['image'] = $request->file('image')->store('services', 'public');
        }

        $service->update($data);

        return response()->json([
            'message' => 'Berhasil diperbarui',
            'data' => $service
        ], 200);
    }

    // DELETE
    public function destroy($id)
    {
        $service = Service::findOrFail($id);

        // Hapus file gambar dari storage agar tidak menjadi sampah
        if ($service->image && Storage::disk('public')->exists($service->image)) {
            Storage::disk('public')->delete($service->image);
        }

        $service->delete();

        return response()->json([
            'message' => 'Berhasil dihapus'
        ], 200);
    }
}
