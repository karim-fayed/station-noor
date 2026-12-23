
import React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { GasStation } from "@/types/station";
import SmartLocationPicker from "./SmartLocationPicker";

interface EditStationDialogProps {
  isOpen: boolean;
  station: Partial<GasStation>;
  onClose: () => void;
  onInputChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  onSubmit: () => void;
}

const EditStationDialog = ({
  isOpen,
  station,
  onClose,
  onInputChange,
  onSubmit,
}: EditStationDialogProps) => {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="rtl max-w-xl">
        <DialogHeader>
          <DialogTitle>تعديل المحطة</DialogTitle>
        </DialogHeader>
        {/* Add your form fields here */}
        <form onSubmit={e => { e.preventDefault(); onSubmit(); }}>
          <div className="mb-4">
            <Label htmlFor="name">اسم المحطة</Label>
            <Input id="name" name="name" value={station.name || ''} onChange={onInputChange} />
          </div>
          <div className="mb-4">
            <SmartLocationPicker
              latitude={station.latitude}
              longitude={station.longitude}
              onCoordinatesChange={(lat, lng) => {
                onInputChange({ target: { name: "latitude", value: String(lat) } } as React.ChangeEvent<HTMLInputElement>);
                onInputChange({ target: { name: "longitude", value: String(lng) } } as React.ChangeEvent<HTMLInputElement>);
              }}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div>
              <Label htmlFor="edit-latitude">خط العرض (Latitude)</Label>
              <Input
                id="edit-latitude"
                name="latitude"
                type="number"
                step="0.000001"
                value={station.latitude || ''}
                onChange={onInputChange}
              />
            </div>
            <div>
              <Label htmlFor="edit-longitude">خط الطول (Longitude)</Label>
              <Input
                id="edit-longitude"
                name="longitude"
                type="number"
                step="0.000001"
                value={station.longitude || ''}
                onChange={onInputChange}
              />
            </div>
          </div>
          {/* Add more fields as needed */}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>إلغاء</Button>
            <Button type="submit">حفظ التغييرات</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditStationDialog;