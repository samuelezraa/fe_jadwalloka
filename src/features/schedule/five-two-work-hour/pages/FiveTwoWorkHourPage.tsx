import React, { useState, useEffect } from 'react';
import { useFiveTwoWorkHour } from '../hooks/useFiveTwoWorkHour';
import { useDepartemen } from '../../../master-data/departemen/hooks/useDepartemen';
import { useSubDepartemen } from '../../../master-data/sub-departemen/hooks/useSubDepartemen';
import { FiveTwoWorkHourTable } from '../components/FiveTwoWorkHourTable';
import { FiveTwoWorkHourDialog } from '../components/FiveTwoWorkHourDialog';
import { ConfirmAlertDialog } from '@/components/ui/ConfirmAlertDialog';
import { fiveTwoWorkHourService } from '../services/five-two-work-hour.service';
import type { FiveTwoWorkHourEmployee } from '../types/five-two-work-hour.type';
import type { FiveTwoWorkHourFormValues } from '../schemas/five-two-work-hour.schema';

export const FiveTwoWorkHourPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [subDeptFilter, setSubDeptFilter] = useState('');

  const { departemens = [] } = useDepartemen('', 'true');
  const { subDepartemens = [] } = useSubDepartemen('', '', 'true');

  const {
    schedules,
    meta,
    setPage,
    setPageSize,
    updateSchedule,
    refetch,
  } = useFiveTwoWorkHour(searchQuery, deptFilter, subDeptFilter, 'true');

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<FiveTwoWorkHourEmployee | null>(null);
  const [pendingFormData, setPendingFormData] = useState<FiveTwoWorkHourFormValues | null>(null);
  const [isSubmittingApi, setIsSubmittingApi] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const [alertConfig, setAlertConfig] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    variant: 'primary' | 'danger';
  }>({
    isOpen: false,
    title: '',
    description: '',
    variant: 'primary',
  });

  useEffect(() => {
    if (alertConfig.isOpen) {
      const timer = setTimeout(() => {
        setAlertConfig((prev) => ({ ...prev, isOpen: false }));
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [alertConfig.isOpen]);

  const handleOpenEdit = async (item: FiveTwoWorkHourEmployee) => {
    const fallbackItem = Array.isArray(schedules)
      ? schedules.find((sched) => String(sched.id) === String(item.id)) ?? item
      : item;

    setSelectedItem(fallbackItem);
    setIsDialogOpen(true);

    const targetId = fallbackItem.id ?? fallbackItem.employee_id;
    if (!targetId) return;

    try {
      const detail = await fiveTwoWorkHourService.getById(targetId);
      if (detail) {
        setSelectedItem({
          ...fallbackItem,
          ...detail,
          schedule_details:
            Array.isArray(detail.schedule_details) && detail.schedule_details.length > 0
              ? detail.schedule_details
              : fallbackItem.schedule_details,
        });
      }
    } catch {
      // Tetap gunakan fallbackItem jika fetch detail gagal
    }
  };

  const handleSubmitForm = (formData: FiveTwoWorkHourFormValues) => {
    setPendingFormData(formData);
    setIsConfirmOpen(true);
  };

  const handleCancelConfirm = () => {
    setIsConfirmOpen(false);
  };

  const handleExport = async () => {
    try {
      await fiveTwoWorkHourService.exportData(undefined, {
        search: searchQuery,
        department_id: deptFilter,
        sub_department_id: subDeptFilter,
        status: 'true',
      });
    } catch {
      setAlertConfig({
        isOpen: true,
        title: 'Export Gagal!',
        description: 'Gagal mengunduh data jam kerja.',
        variant: 'danger',
      });
    }
  };

  const handleImportFile = async (file: File) => {
    try {
      await fiveTwoWorkHourService.importData(file);
      await refetch();
      setAlertConfig({
        isOpen: true,
        title: 'Berhasil Diimpor!',
        description: 'Data jam kerja berhasil diimpor.',
        variant: 'primary',
      });
    } catch (err: any) {
      throw err;
    }
  };

  const handleConfirmSave = async () => {
    if (!pendingFormData || !selectedItem) return;

    const targetId = selectedItem.id ?? selectedItem.employee_id;

    if (!targetId) {
      setAlertConfig({
        isOpen: true,
        title: 'Gagal Menyimpan!',
        description: 'ID Jadwal tidak ditemukan.',
        variant: 'danger',
      });
      return;
    }

    setIsDialogOpen(false);
    setIsConfirmOpen(false);
    setIsSubmittingApi(true);

    try {
      await updateSchedule(targetId, pendingFormData);

      setAlertConfig({
        isOpen: true,
        title: 'Berhasil Diperbarui!',
        description: `Pengaturan jam kerja "${selectedItem.employee_name || selectedItem.name || 'Karyawan'}" berhasil diperbarui.`,
        variant: 'primary',
      });

      setPendingFormData(null);
      setSelectedItem(null);
    } catch (error: any) {
      const errorMessage =
        error?.response?.data?.message || 'Gagal menyimpan data Jam Kerja. Silakan coba lagi.';
      setAlertConfig({
        isOpen: true,
        title: 'Gagal Menyimpan!',
        description: errorMessage,
        variant: 'danger',
      });
    } finally {
      setIsSubmittingApi(false);
    }
  };

  return (
    <div className="space-y-6">
      <FiveTwoWorkHourTable
        data={Array.isArray(schedules) ? schedules : []}
        meta={meta}
        setPage={setPage}
        setPageSize={setPageSize}
        onEdit={handleOpenEdit}
        onExport={handleExport}
        onImport={handleImportFile}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        deptFilter={deptFilter}
        onDeptFilterChange={setDeptFilter}
        subDeptFilter={subDeptFilter}
        onSubDeptFilterChange={setSubDeptFilter}
        departemenList={departemens}
        subDepartemenList={subDepartemens}
      />

      <FiveTwoWorkHourDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        initialData={selectedItem}
        onSubmit={handleSubmitForm}
      />

      <ConfirmAlertDialog
        isOpen={isConfirmOpen}
        onClose={handleCancelConfirm}
        onConfirm={handleConfirmSave}
        title="Simpan Perubahan Jam Kerja?"
        description={`Apakah Anda yakin ingin memperbarui pengaturan jam kerja untuk "${selectedItem?.employee_name || selectedItem?.name || 'Karyawan'}"?`}
        confirmText="Ya, Simpan"
        variant="warning"
        isLoading={isSubmittingApi}
      />

      <ConfirmAlertDialog
        isOpen={alertConfig.isOpen}
        onClose={() => setAlertConfig((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={() => {}}
        title={alertConfig.title}
        description={alertConfig.description}
        variant={alertConfig.variant}
        confirmText=""
        cancelText=""
        showCancelButton={false}
        autoClose={true}
      />
    </div>
  );
};

export default FiveTwoWorkHourPage;
