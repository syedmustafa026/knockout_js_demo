// --- Mock "ERP"/"CRM" APIs for the demo (no network calls) ---
const mockApi = {
    getTechnicians() {
        return Promise.resolve([
            { id: 't1', name: 'Ayesha Khan' },
            { id: 't2', name: 'Bilal Ahmed' },
            { id: 't3', name: 'Sadia Malik' },
        ]);
    },
    getTechnicianAvailability(techId) {
        // Simulate latency
        return new Promise(resolve => {
            setTimeout(() => {
                // Generate 3 slots starting from +1 hour
                const base = new Date();
                base.setMinutes(0, 0, 0);
                base.setHours(base.getHours() + 1);
                const slots = [0, 2, 4].map(h => {
                    const d = new Date(base.getTime());
                    d.setHours(base.getHours() + h);
                    return d;
                });
                resolve({
                    next: slots[0],
                    slots: slots
                });
            }, 600);
        });
    },
    getAvailableParts() {
        return new Promise(resolve => {
            setTimeout(() => {
                resolve([
                    { id: 'p1', sku: 'BRK-210', name: 'Brake Pad', stock: 12 },
                    { id: 'p2', sku: 'FLT-332', name: 'Air Filter', stock: 0 },
                    { id: 'p3', sku: 'OIL-5W30', name: 'Engine Oil 5W-30', stock: 47 },
                    { id: 'p4', sku: 'SPK-777', name: 'Spark Plug', stock: 8 },
                ]);
            }, 500);
        });
    },
    saveJob(payload) {
        return new Promise(resolve => {
            setTimeout(() => resolve({ ok: true, id: Math.floor(Math.random() * 100000) }), 600);
        });
    }
};

// --- Utilities ---
function toLocalInputValue(date) {
    const pad = n => String(n).padStart(2, '0');
    const yyyy = date.getFullYear();
    const MM = pad(date.getMonth() + 1);
    const dd = pad(date.getDate());
    const hh = pad(date.getHours());
    const mm = pad(date.getMinutes());
    return `${yyyy}-${MM}-${dd}T${hh}:${mm}`;
}
function humanDate(date) {
    return date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

// --- Knockout ViewModel ---
class CRMFormVM {
    constructor() {
        const self = this;

        // Data
        self.technicians = ko.observableArray([]);
        self.technicianId = ko.observable();
        self.scheduledDateInput = ko.observable(''); // bound to <input type="datetime-local">
        self.isLoadingAvailability = ko.observable(false);
        self.timeSlots = ko.observableArray([]); // [{date: Date, human: string}]

        self.showPartsPicker = ko.observable(false);
        self.isLoadingParts = ko.observable(false);
        self.availableParts = ko.observableArray([]);
        self.selectedPart = ko.observable(null);
        self.quantity = ko.observable(1);

        self.saveStatus = ko.observable('');

        self.selectedPartText = ko.pureComputed(function () {
            const p = self.selectedPart();
            return p ? `${p.name} (SKU ${p.sku})` : 'None selected';
        });

        self.canSave = ko.pureComputed(function () {
            return !!self.technicianId() && !!self.scheduledDateInput() && !!self.selectedPart() && Number(self.quantity()) > 0;
        });

        // Behaviors
        self.useSlot = function (slot) {
            self.scheduledDateInput(toLocalInputValue(slot.date));
        };

        self.openPartsPicker = function () {
            self.showPartsPicker(true);
            if (self.availableParts().length === 0) {
                self.isLoadingParts(true);
                mockApi.getAvailableParts().then(parts => {
                    self.availableParts(parts);
                    self.isLoadingParts(false);
                });
            }
        };
        self.closePartsPicker = function () { self.showPartsPicker(false); };
        self.selectPart = function (part) {
            self.selectedPart(part);
            self.showPartsPicker(false);
        };

        self.saveFakeOrder = function () {
            self.saveStatus('Saving…');
            const payload = {
                technicianId: self.technicianId(),
                scheduledDate: self.scheduledDateInput(),
                partId: self.selectedPart()?.id,
                quantity: Number(self.quantity())
            };

            mockApi.saveJob(payload).then(res => {
                console.log('Saving payload:', payload);
                self.saveStatus(res.ok ? `Saved! Job ID ${res.id}` : 'Save failed');
            });
        };

        // Reactions
        self.technicianId.subscribe(function (newId) {
            if (!newId) { self.timeSlots([]); return; }
            self.isLoadingAvailability(true);
            mockApi.getTechnicianAvailability(newId).then(info => {
                const slots = info.slots.map(d => ({ date: d, human: humanDate(d) }));
                self.timeSlots(slots);
                // Auto-suggest the first slot
                self.scheduledDateInput(toLocalInputValue(info.next));
                self.isLoadingAvailability(false);
            });
        });

        // Init
        (function init() {
            mockApi.getTechnicians().then(list => self.technicians(list));
        })();
    }
}

// Boot
ko.applyBindings(new CRMFormVM());